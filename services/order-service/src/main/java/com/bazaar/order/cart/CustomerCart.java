package com.bazaar.order.cart;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.bazaar.order.api.CartRequest;

import tools.jackson.databind.ObjectMapper;

@Service
public class CustomerCart {

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    public CustomerCart(JdbcTemplate jdbc, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public CartDocument get(String customerId) {
        requireCustomer(customerId);
        List<CartDocument> found = jdbc.query(
                "SELECT document, updated_at FROM customer_cart WHERE customer_id = ?",
                (rs, row) -> read(rs.getString("document"), rs.getTimestamp("updated_at").toInstant()),
                customerId);
        return found.isEmpty() ? CartDocument.empty() : found.get(0);
    }

    @Transactional
    public CartDocument save(String customerId, CartRequest request) {
        requireCustomer(customerId);
        CartDocument document = CartDocument.from(request);
        Instant now = Instant.now();
        jdbc.update("""
                INSERT INTO customer_cart (customer_id, document, updated_at)
                VALUES (?, ?::jsonb, ?)
                ON CONFLICT (customer_id) DO UPDATE
                SET document = EXCLUDED.document, updated_at = EXCLUDED.updated_at
                """, customerId, objectMapper.writeValueAsString(document.body()), Timestamp.from(now));
        return document.withUpdatedAt(now);
    }

    private CartDocument read(String json, Instant updatedAt) {
        try {
            Stored stored = objectMapper.readValue(json, Stored.class);
            return CartDocument.stored(stored, updatedAt);
        } catch (RuntimeException exception) {
            return CartDocument.empty();
        }
    }

    private static void requireCustomer(String customerId) {
        if (customerId == null || customerId.isBlank() || customerId.length() > 64) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in to save the cart.");
        }
    }

    public record CartDocument(
            List<CartRequest.CartItem> lines,
            List<CartRequest.CartItem> saved,
            List<UUID> selected,
            String couponCode,
            Instant updatedAt) {

        static CartDocument empty() {
            return new CartDocument(List.of(), List.of(), List.of(), null, null);
        }

        static CartDocument from(CartRequest request) {
            List<CartRequest.CartItem> lines = unique(request.lines());
            List<CartRequest.CartItem> saved = unique(request.saved());
            List<UUID> lineIds = lines.stream().map(CartRequest.CartItem::productId).toList();
            List<UUID> selected = request.selected().stream().filter(lineIds::contains).distinct().toList();
            String coupon = request.couponCode() == null || request.couponCode().isBlank()
                    ? null
                    : request.couponCode().trim();
            return new CartDocument(lines, saved, selected, coupon, null);
        }

        static CartDocument stored(Stored stored, Instant updatedAt) {
            return new CartDocument(
                    stored.lines() == null ? List.of() : stored.lines(),
                    stored.saved() == null ? List.of() : stored.saved(),
                    stored.selected() == null ? List.of() : stored.selected(),
                    stored.couponCode(),
                    updatedAt);
        }

        CartDocument withUpdatedAt(Instant updatedAt) {
            return new CartDocument(lines, saved, selected, couponCode, updatedAt);
        }

        Object body() {
            LinkedHashMap<String, Object> body = new LinkedHashMap<>();
            body.put("lines", lines);
            body.put("saved", saved);
            body.put("selected", selected);
            body.put("couponCode", couponCode);
            return body;
        }

        private static List<CartRequest.CartItem> unique(List<CartRequest.CartItem> items) {
            LinkedHashMap<UUID, CartRequest.CartItem> rows = new LinkedHashMap<>();
            for (CartRequest.CartItem item : items) {
                if (rows.containsKey(item.productId())) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "cart is invalid");
                }
                rows.put(item.productId(), item);
            }
            return List.copyOf(rows.values());
        }
    }

    public record Stored(
            List<CartRequest.CartItem> lines,
            List<CartRequest.CartItem> saved,
            List<UUID> selected,
            String couponCode) {
    }
}
