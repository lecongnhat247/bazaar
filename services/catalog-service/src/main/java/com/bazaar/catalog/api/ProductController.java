package com.bazaar.catalog.api;

import java.math.BigDecimal;
import java.net.URI;
import java.util.List;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.bazaar.catalog.product.ProductService;
import com.bazaar.catalog.product.ProductStatus;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/products")
public class ProductController {

    private final ProductService products;

    public ProductController(ProductService products) {
        this.products = products;
    }

    @GetMapping
    public PageResponse<ProductResponse> list(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sort,
            @RequestParam(defaultValue = "desc") String direction,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) List<String> brand,
            @RequestParam(required = false) BigDecimal minRating,
            @RequestParam(defaultValue = "false") boolean discounted,
            @RequestParam(required = false) ProductStatus status,
            @RequestParam(defaultValue = "false") boolean mine) {
        return products.list(jwt, new ProductSearch(
                page, size, sort, direction, q, categoryId, minPrice, maxPrice, status, mine,
                brand == null ? List.of() : brand, minRating, discounted));
    }

    @GetMapping("/suggestions")
    public List<SearchSuggestion> suggestions(@RequestParam(required = false) String q) {
        return products.suggestions(q);
    }

    @GetMapping("/{id}")
    public ProductResponse get(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id,
            @RequestHeader(value = "Bazaar-Read-Source", required = false) String source) {
        return products.get(jwt, id, "database".equals(source));
    }

    @PostMapping
    public ResponseEntity<ProductResponse> create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ProductRequest request) {
        ProductResponse created = products.create(jwt, request);
        return ResponseEntity.created(URI.create("/api/v1/products/" + created.id())).body(created);
    }

    @PutMapping("/{id}")
    public ProductResponse update(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id,
            @Valid @RequestBody ProductRequest request) {
        return products.update(jwt, id, request);
    }

    @PatchMapping("/{id}/status")
    public ProductResponse status(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID id,
            @Valid @RequestBody StatusRequest request) {
        return products.changeStatus(jwt, id, request.status(), request.reason());
    }

    @GetMapping("/{id}/moderation")
    public List<ModerationResponse> moderation(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return products.moderation(jwt, id);
    }

    @PostMapping("/{id}/views")
    public ResponseEntity<Void> view(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        products.recordView(jwt, id);
        return ResponseEntity.noContent().build();
    }
}
