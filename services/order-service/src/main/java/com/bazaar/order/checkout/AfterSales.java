package com.bazaar.order.checkout;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.bazaar.order.outbox.OutboxStore;

import com.bazaar.order.checkout.DownstreamClient.CatalogProduct;
import com.bazaar.order.checkout.OrderTransactions.Line;
import com.bazaar.order.checkout.OrderTransactions.OrderRow;

@Service
public class AfterSales {

    private final JdbcTemplate jdbc;
    private final OrderTransactions transactions;
    private final DownstreamClient downstream;
    private final OutboxStore outbox;
    private final String orderTopic;

    public AfterSales(
            JdbcTemplate jdbc,
            OrderTransactions transactions,
            DownstreamClient downstream,
            OutboxStore outbox,
            @Value("${bazaar.order.events-topic:bazaar.order.events}") String orderTopic) {
        this.jdbc = jdbc;
        this.transactions = transactions;
        this.downstream = downstream;
        this.outbox = outbox;
        this.orderTopic = orderTopic;
    }

    public record View(
            UUID id,
            String kind,
            UUID productId,
            int quantity,
            UUID replacementProductId,
            BigDecimal refundAmount,
            String note,
            String status,
            Instant createdAt) {
    }

    @Transactional(readOnly = true)
    public List<View> list(OrderAccess access, UUID orderId) {
        transactions.get(access, orderId);
        return rows(orderId);
    }

    @Transactional
    public View request(
            OrderAccess access, UUID orderId, String kind, UUID productId, int quantity,
            UUID replacementProductId, String note, Instant now) {
        OrderRow order = transactions.get(access, orderId);
        if (!"CONFIRMED".equals(order.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only a confirmed order can be returned or exchanged.");
        }
        Line line = order.lines().stream().filter(item -> item.productId().equals(productId)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "That product is not on this order."));
        if (quantity > line.quantity()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The quantity is higher than the line.");
        }
        Integer already = jdbc.queryForObject("""
                SELECT COALESCE(SUM(quantity), 0) FROM after_sale
                WHERE order_id = ? AND product_id = ? AND status IN ('REQUESTED', 'ACCEPTED')
                """, Integer.class, orderId, productId);
        if (already != null && already + quantity > line.quantity()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Those units already have a request.");
        }
        UUID replacement = null;
        BigDecimal refund = BigDecimal.ZERO.setScale(2);
        if ("EXCHANGE".equals(kind)) {
            if (replacementProductId == null || replacementProductId.equals(productId)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Choose a different replacement product.");
            }
            CatalogProduct product;
            try {
                product = downstream.product(replacementProductId);
            } catch (DownstreamFailure failure) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Replacement product is not available.");
            }
            if (product == null || !"ACTIVE".equals(product.status())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Replacement product is not available.");
            }
            replacement = replacementProductId;
        } else if ("RETURN".equals(kind)) {
            refund = share(line.lineTotal(), line.discount(), line.quantity(), quantity);
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "kind is invalid");
        }
        UUID id = UUID.randomUUID();
        String cleaned = note == null || note.isBlank() ? null : note.trim();
        jdbc.update("""
                INSERT INTO after_sale (
                    id, order_id, customer_id, seller_id, kind, product_id, quantity, replacement_product_id,
                    refund_amount, note, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'REQUESTED', ?, ?)
                """, id, orderId, access.subject(), line.sellerId(), kind, productId, quantity, replacement,
                refund, cleaned, Timestamp.from(now), Timestamp.from(now));
        if ("RETURN".equals(kind)) {
            java.util.Map<String, Object> payload = new java.util.LinkedHashMap<>();
            payload.put("status", "REQUESTED");
            payload.put("customerId", access.subject());
            payload.put("orderId", orderId.toString());
            payload.put("requestId", id.toString());
            payload.put("productId", productId.toString());
            payload.put("quantity", quantity);
            payload.put("amount", refund.toPlainString());
            payload.put("currency", order.currency().trim());
            outbox.add("refund.requested", "order", orderId.toString(), orderId, payload, now, orderTopic);
        }
        return rows(orderId).stream().filter(row -> row.id().equals(id)).findFirst().orElseThrow();
    }

    @Transactional
    public View decide(String sellerId, UUID orderId, UUID requestId, String status, Instant now) {
        int changed = jdbc.update("""
                UPDATE after_sale SET status = ?, updated_at = ?
                WHERE id = ? AND order_id = ? AND seller_id = ? AND status = 'REQUESTED'
                """, status, Timestamp.from(now), requestId, orderId, sellerId);
        if (changed != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The request can no longer be changed.");
        }
        return rows(orderId).stream().filter(row -> row.id().equals(requestId)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Request was not found."));
    }

    public String invoice(OrderAccess access, UUID orderId) {
        OrderRow order = transactions.get(access, orderId);
        OrderResponse response = transactions.response(order);
        StringBuilder text = new StringBuilder();
        text.append("BAZAAR\n");
        text.append("Order ").append(response.id()).append('\n');
        text.append("Status ").append(response.status()).append('\n');
        text.append("Customer ").append(response.customerId()).append('\n');
        text.append('\n');
        for (ItemResponse item : response.items()) {
            text.append(item.name()).append("  x").append(item.quantity())
                    .append("  ").append(item.lineTotal().toPlainString()).append(' ').append(response.currency()).append('\n');
        }
        text.append('\n');
        if (response.discountTotal() != null && response.discountTotal().signum() > 0) {
            text.append("Coupon ").append(response.discountTotal().toPlainString()).append('\n');
        }
        if (response.offerDiscount() != null && response.offerDiscount().signum() > 0) {
            text.append("Offer ").append(response.offerDiscount().toPlainString()).append('\n');
        }
        if (response.shippingFee() != null && response.shippingFee().signum() > 0) {
            text.append("Shipping ").append(response.shippingFee().toPlainString()).append('\n');
        }
        if (response.giftCardAmount() != null && response.giftCardAmount().signum() > 0) {
            text.append("Gift card ").append(response.giftCardAmount().toPlainString()).append('\n');
        }
        text.append("Total ").append(response.total().toPlainString()).append(' ').append(response.currency()).append('\n');
        text.append("\nPayment on this shop is simulated. This file is a copy of the saved order, not a tax invoice.\n");
        return text.toString();
    }

    static BigDecimal share(BigDecimal lineTotal, BigDecimal discount, int lineQuantity, int requested) {
        long net = cents(lineTotal) - cents(discount == null ? BigDecimal.ZERO : discount);
        if (net < 0 || lineQuantity < 1) {
            return BigDecimal.ZERO.setScale(2);
        }
        return BigDecimal.valueOf(net * requested / lineQuantity, 2);
    }

    private static long cents(BigDecimal amount) {
        return amount.setScale(2, RoundingMode.HALF_UP).movePointRight(2).longValueExact();
    }

    private List<View> rows(UUID orderId) {
        return jdbc.query("""
                SELECT id, kind, product_id, quantity, replacement_product_id, refund_amount, note, status, created_at
                FROM after_sale WHERE order_id = ? ORDER BY created_at
                """, (rs, row) -> new View(
                        rs.getObject("id", UUID.class),
                        rs.getString("kind"),
                        rs.getObject("product_id", UUID.class),
                        rs.getInt("quantity"),
                        rs.getObject("replacement_product_id", UUID.class),
                        rs.getBigDecimal("refund_amount"),
                        rs.getString("note"),
                        rs.getString("status"),
                        rs.getTimestamp("created_at").toInstant()),
                orderId);
    }
}
