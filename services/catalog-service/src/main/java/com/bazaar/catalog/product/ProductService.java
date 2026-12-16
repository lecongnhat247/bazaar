package com.bazaar.catalog.product;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import com.bazaar.catalog.api.ImageRequest;
import com.bazaar.catalog.cache.CatalogCache;
import com.bazaar.catalog.api.PageResponse;
import com.bazaar.catalog.api.ProductRequest;
import com.bazaar.catalog.api.ProductResponse;
import com.bazaar.catalog.api.ProductSearch;
import com.bazaar.catalog.api.SearchSuggestion;
import com.bazaar.catalog.category.Category;
import com.bazaar.catalog.category.CategoryRepository;
import com.bazaar.catalog.outbox.OutboxStore;
import com.bazaar.catalog.search.SearchLanguage;
import com.bazaar.catalog.security.CatalogAccess;
import com.bazaar.catalog.seller.SellerStatusCheck;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;

@Service
public class ProductService {

    private static final Map<String, String> SORTS = Map.of(
            "createdAt", "createdAt",
            "name", "name",
            "price", "price");
    private static final Set<String> DIRECTIONS = Set.of("asc", "desc");

    private final ProductRepository products;
    private final CategoryRepository categories;
    private final OutboxStore outbox;
    private final CatalogCache cache;
    private final SellerStatusCheck sellers;
    private final ProductModerationRepository moderation;
    private final JdbcTemplate jdbc;

    public ProductService(
            ProductRepository products,
            CategoryRepository categories,
            OutboxStore outbox,
            CatalogCache cache,
            SellerStatusCheck sellers,
            ProductModerationRepository moderation,
            JdbcTemplate jdbc) {
        this.products = products;
        this.categories = categories;
        this.outbox = outbox;
        this.cache = cache;
        this.sellers = sellers;
        this.moderation = moderation;
        this.jdbc = jdbc;
    }

    @Transactional
    public ProductResponse create(Jwt jwt, ProductRequest request) {
        CatalogAccess access = CatalogAccess.from(jwt);
        if (!access.seller()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only a seller can create a product.");
        }
        if (!access.admin()) {
            sellers.requireActive(jwt);
        }
        Product product = new Product(
                UUID.randomUUID(),
                access.subject(),
                category(request.categoryId()),
                request.name().trim(),
                blankToNull(request.description()),
                request.sku().trim(),
                money(request.price()),
                request.currency(),
                Instant.now());
        product.setAttributes(attributes(request.attributes()));
        product.replaceImages(images(request.images()));
        return ProductResponse.from(products.saveAndFlush(product));
    }

    @Transactional
    public ProductResponse update(Jwt jwt, UUID id, ProductRequest request) {
        Product product = editable(jwt, id);
        product.setCategory(category(request.categoryId()));
        product.setName(request.name().trim());
        product.setDescription(blankToNull(request.description()));
        product.setSku(request.sku().trim());
        product.setPrice(money(request.price()));
        product.setCurrency(request.currency());
        product.setAttributes(attributes(request.attributes()));
        product.replaceImages(images(request.images()));
        product.setUpdatedAt(Instant.now());
        Product saved = products.saveAndFlush(product);
        if (saved.getStatus() == ProductStatus.ACTIVE) {
            catalogEvent("catalog.product-updated", saved);
        }
        evictAfterCommit(saved.getId());
        return ProductResponse.from(saved);
    }

    @Transactional
    public ProductResponse changeStatus(Jwt jwt, UUID id, ProductStatus status, String reason) {
        Product product = editable(jwt, id);
        CatalogAccess access = CatalogAccess.from(jwt);
        ProductStatus previous = product.getStatus();
        if (status == ProductStatus.ACTIVE && previous != ProductStatus.ACTIVE && !access.admin()) {
            sellers.requireActive(jwt);
        }
        if (!previous.canTransitionTo(status)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "That status change is not allowed.");
        }
        if (access.admin() && previous != status && (reason == null || reason.isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "reason is required");
        }
        Instant now = Instant.now();
        product.setStatus(status);
        product.setUpdatedAt(now);
        if (access.admin() && previous != status) {
            moderation.save(new ProductModeration(
                    UUID.randomUUID(),
                    access.subject(),
                    product.getId(),
                    "STATUS",
                    reason.trim(),
                    status.name(),
                    now));
        }
        if (previous != status && status == ProductStatus.ACTIVE) {
            catalogEvent("catalog.product-published", product);
        } else if (previous == ProductStatus.ACTIVE && status != ProductStatus.ACTIVE) {
            catalogEvent("catalog.product-unpublished", product);
        }
        evictAfterCommit(product.getId());
        return ProductResponse.from(product);
    }

    @Transactional
    public void recordView(Jwt jwt, UUID id) {
        CatalogAccess access = CatalogAccess.from(jwt);
        if (!access.customer()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only a customer can record a product view.");
        }
        Product product = products.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product was not found."));
        if (product.getStatus() != ProductStatus.ACTIVE) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product was not found.");
        }
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("customerId", access.subject());
        payload.put("name", product.getName());
        payload.put("status", product.getStatus().name());
        if (product.getCategory() != null) {
            payload.put("categoryId", product.getCategory().getId().toString());
        }
        outbox.add("catalog.product-viewed", "catalog", product.getId().toString(), product.getId(), payload, Instant.now());
    }

    @Transactional(readOnly = true)
    public List<com.bazaar.catalog.api.ModerationResponse> moderation(Jwt jwt, UUID id) {
        CatalogAccess access = CatalogAccess.from(jwt);
        if (!access.staff()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only staff can read moderation history.");
        }
        if (!products.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product was not found.");
        }
        return moderation.findByProductIdOrderByCreatedAtDesc(id).stream()
                .map(com.bazaar.catalog.api.ModerationResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProductResponse get(Jwt jwt, UUID id, boolean database) {
        if (!database) {
            ProductResponse cached = cache.product(id);
            if (cached != null && cached.status() == ProductStatus.ACTIVE) {
                return cached;
            }
        }
        CatalogAccess access = CatalogAccess.from(jwt);
        Product product = products.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product was not found."));
        boolean owner = !access.subject().isEmpty() && product.getSellerId().equals(access.subject());
        if (product.getStatus() != ProductStatus.ACTIVE && !access.staff() && !owner) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Product was not found.");
        }
        ProductResponse response = ProductResponse.from(product);
        if (!database) {
            cache.putProduct(response);
        }
        return response;
    }

    @Transactional(readOnly = true)
    public PageResponse<ProductResponse> list(Jwt jwt, ProductSearch search) {
        CatalogAccess access = CatalogAccess.from(jwt);
        validatePage(search);
        if (search.mine() && !access.seller()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only a seller can list their own products.");
        }
        if (search.minPrice() != null && search.maxPrice() != null && search.minPrice().compareTo(search.maxPrice()) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "minPrice is invalid");
        }
        if (search.minRating() != null
                && (search.minRating().compareTo(BigDecimal.ONE) < 0 || search.minRating().compareTo(new BigDecimal("5")) > 0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "minRating is invalid");
        }
        brands(search.brands());
        ProductStatus status = visibleStatus(access, search);
        if (status == null && search.status() != null && search.status() != ProductStatus.ACTIVE && !canSeeNonActive(access, search)) {
            return new PageResponse<>(List.of(), search.page(), search.size(), 0, 0);
        }
        String property = SORTS.get(search.sort());
        if (property == null || !DIRECTIONS.contains(search.direction())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "sort is invalid");
        }
        SearchLanguage.Reading reading = SearchLanguage.read(search.keyword());
        if (reading.maxPrice() != null) {
            BigDecimal cap = search.maxPrice() == null ? reading.maxPrice() : search.maxPrice().min(reading.maxPrice());
            search = new ProductSearch(
                    search.page(), search.size(), search.sort(), search.direction(), search.keyword(),
                    search.categoryId(), search.minPrice(), cap, search.status(), search.mine(),
                    search.brands(), search.minRating(), search.discounted());
        }
        String listKey = access.staff() ? null : cache.publicListKey(search);
        if (listKey != null) {
            PageResponse<ProductResponse> cached = cache.list(listKey);
            if (cached != null) {
                return cached;
            }
        }
        Sort.Direction direction = "asc".equals(search.direction()) ? Sort.Direction.ASC : Sort.Direction.DESC;
        Page<Product> page = products.findAll(specification(access, search, status, reading), PageRequest.of(
                search.page(), search.size(), Sort.by(direction, property)));
        PageResponse<ProductResponse> response = new PageResponse<>(
                page.getContent().stream().map(ProductResponse::from).toList(),
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages());
        if (listKey != null) {
            cache.putList(listKey, response);
        }
        return response;
    }

    private Specification<Product> specification(
            CatalogAccess access, ProductSearch search, ProductStatus status, SearchLanguage.Reading reading) {
        return (root, query, builder) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (search.mine()) {
                predicates.add(builder.equal(root.get("sellerId"), access.subject()));
            }
            if (status != null) {
                predicates.add(builder.equal(root.get("status"), status));
            }
            if (search.categoryId() != null) {
                predicates.add(builder.equal(root.get("category").get("id"), search.categoryId()));
            }
            if (search.minPrice() != null) {
                predicates.add(builder.greaterThanOrEqualTo(root.get("price"), search.minPrice()));
            }
            if (search.maxPrice() != null) {
                predicates.add(builder.lessThanOrEqualTo(root.get("price"), search.maxPrice()));
            }
            List<String> brands = brands(search.brands());
            if (!brands.isEmpty()) {
                predicates.add(builder.lower(root.get("brand")).in(brands));
            }
            if (search.minRating() != null) {
                predicates.add(builder.greaterThanOrEqualTo(root.get("rating"), search.minRating()));
            }
            if (search.discounted()) {
                predicates.add(builder.greaterThan(root.get("compareAtPrice"), root.get("price")));
            }
            if (reading.interpreted()) {
                for (List<String> group : reading.groups()) {
                    List<Predicate> choices = new ArrayList<>();
                    for (String word : group) {
                        choices.add(matches(root, query, builder, "%" + like(word) + "%"));
                    }
                    if (!choices.isEmpty()) {
                        predicates.add(builder.or(choices.toArray(Predicate[]::new)));
                    }
                }
            } else if (search.keyword() != null && !search.keyword().isBlank()) {
                predicates.add(matches(root, query, builder, "%" + like(search.keyword()) + "%"));
            }
            return builder.and(predicates.toArray(Predicate[]::new));
        };
    }

    private static Predicate matches(Root<Product> root, CriteriaQuery<?> query, CriteriaBuilder builder, String pattern) {
        List<Predicate> fields = new ArrayList<>();
        fields.add(builder.like(builder.lower(root.get("name")), pattern, '\\'));
        fields.add(builder.like(builder.lower(builder.coalesce(root.get("description"), "")), pattern, '\\'));
        fields.add(builder.like(builder.lower(root.get("category").get("name")), pattern, '\\'));
        fields.add(builder.like(builder.lower(builder.coalesce(root.get("brand"), "")), pattern, '\\'));
        fields.add(builder.like(builder.lower(builder.coalesce(root.get("attributeText"), "")), pattern, '\\'));
        if (query != null) {
            Subquery<Integer> images = query.subquery(Integer.class);
            Root<ProductImage> image = images.from(ProductImage.class);
            images.select(builder.literal(1));
            images.where(
                    builder.equal(image.get("product"), root),
                    builder.like(builder.lower(builder.coalesce(image.get("altText"), "")), pattern, '\\'));
            fields.add(builder.exists(images));
        }
        return builder.or(fields.toArray(Predicate[]::new));
    }

    private static ProductStatus visibleStatus(CatalogAccess access, ProductSearch search) {
        if (canSeeNonActive(access, search)) {
            return search.status();
        }
        if (search.status() != null && search.status() != ProductStatus.ACTIVE) {
            return null;
        }
        return ProductStatus.ACTIVE;
    }

    private static boolean canSeeNonActive(CatalogAccess access, ProductSearch search) {
        return access.staff() || (search.mine() && access.seller());
    }

    private void evictAfterCommit(UUID productId) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            cache.evictProduct(productId.toString());
            cache.evictLists();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                cache.evictProduct(productId.toString());
                cache.evictLists();
            }
        });
    }

    private void catalogEvent(String eventType, Product product) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("name", product.getName());
        payload.put("sku", product.getSku());
        payload.put("price", product.getPrice().toPlainString());
        payload.put("currency", product.getCurrency());
        payload.put("status", product.getStatus().name());
        payload.put("sellerId", product.getSellerId());
        if (product.getCategory() != null) {
            payload.put("categoryId", product.getCategory().getId().toString());
        }
        outbox.add(eventType, "catalog", product.getId().toString(), product.getId(), payload, product.getUpdatedAt());
    }

    private Product editable(Jwt jwt, UUID id) {
        CatalogAccess access = CatalogAccess.from(jwt);
        if (!access.seller()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only a seller can change a product.");
        }
        Product product = products.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product was not found."));
        if (!access.admin() && !product.getSellerId().equals(access.subject())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot change this product.");
        }
        return product;
    }

    private Category category(UUID id) {
        return categories.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "categoryId is invalid"));
    }

    private static List<String> brands(List<String> raw) {
        if (raw == null || raw.isEmpty()) {
            return List.of();
        }
        if (raw.size() > 20) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "brand is invalid");
        }
        List<String> names = new ArrayList<>();
        for (String item : raw) {
            if (item == null || item.isBlank()) {
                continue;
            }
            String name = item.trim();
            if (name.length() > 80) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "brand is invalid");
            }
            names.add(name.toLowerCase(Locale.ROOT));
        }
        return names;
    }

    private static void validatePage(ProductSearch search) {
        if (search.page() < 0 || search.size() < 1 || search.size() > 50) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "page is invalid");
        }
    }

    private static BigDecimal money(BigDecimal price) {
        try {
            return price.setScale(2, RoundingMode.UNNECESSARY);
        } catch (ArithmeticException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "price is invalid");
        }
    }

    private static Map<String, String> attributes(Map<String, String> raw) {
        if (raw == null || raw.isEmpty()) {
            return new LinkedHashMap<>();
        }
        if (raw.size() > 20) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "attributes is invalid");
        }
        Map<String, String> copy = new LinkedHashMap<>();
        for (Map.Entry<String, String> entry : raw.entrySet()) {
            String key = entry.getKey() == null ? "" : entry.getKey().trim();
            String value = entry.getValue() == null ? "" : entry.getValue().trim();
            if (key.isEmpty() || key.length() > 40 || value.length() > 200) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "attributes is invalid");
            }
            copy.put(key, value);
        }
        return copy;
    }

    private static boolean allowedImageUrl(String url) {
        if (url.startsWith("https://") || url.startsWith("http://")) {
            return !url.contains(" ");
        }
        return url.matches("/media/[a-z0-9]+(?:-[a-z0-9]+)*\\.svg");
    }

    private static List<ProductImage> images(List<ImageRequest> requests) {
        if (requests == null || requests.isEmpty()) {
            return List.of();
        }
        List<ProductImage> images = new ArrayList<>();
        for (int i = 0; i < requests.size(); i++) {
            ImageRequest request = requests.get(i);
            String url = request.url().trim();
            if (!allowedImageUrl(url)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "images is invalid");
            }
            images.add(new ProductImage(UUID.randomUUID(), url, blankToNull(request.altText()), i));
        }
        return images;
    }

    @Transactional(readOnly = true)
    public List<SearchSuggestion> suggestions(String keyword) {
        if (keyword == null || keyword.isBlank() || keyword.trim().length() > 80) {
            return List.of();
        }
        String pattern = "%" + like(keyword) + "%";
        List<SearchSuggestion> suggestions = new ArrayList<>();
        suggestions.addAll(suggest("product", """
                SELECT DISTINCT name
                FROM product
                WHERE status = 'ACTIVE' AND lower(name) LIKE ? ESCAPE '\\'
                ORDER BY name
                LIMIT 5
                """, pattern));
        suggestions.addAll(suggest("category", """
                SELECT DISTINCT category.name
                FROM category
                JOIN product ON product.category_id = category.id
                WHERE product.status = 'ACTIVE' AND lower(category.name) LIKE ? ESCAPE '\\'
                ORDER BY category.name
                LIMIT 3
                """, pattern));
        suggestions.addAll(suggest("brand", """
                SELECT DISTINCT brand
                FROM product
                WHERE status = 'ACTIVE' AND brand IS NOT NULL AND lower(brand) LIKE ? ESCAPE '\\'
                ORDER BY brand
                LIMIT 3
                """, pattern));
        suggestions.addAll(suggest("attribute", """
                SELECT DISTINCT attr.value
                FROM product
                CROSS JOIN LATERAL jsonb_each_text(product.attributes) AS attr(key, value)
                WHERE product.status = 'ACTIVE'
                  AND length(attr.value) BETWEEN 1 AND 80
                  AND lower(attr.value) LIKE ? ESCAPE '\\'
                ORDER BY attr.value
                LIMIT 4
                """, pattern));
        return suggestions;
    }

    private List<SearchSuggestion> suggest(String kind, String sql, String pattern) {
        return jdbc.query(sql, (rs, row) -> new SearchSuggestion(kind, rs.getString(1)), pattern);
    }

    private static String like(String keyword) {
        return keyword.trim().toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
    }

    private static String blankToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
