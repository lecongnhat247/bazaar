package com.bazaar.payment.pay;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.bazaar.payment.outbox.OutboxStore;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;

@Service
public class PaymentTransactions {

    private final JdbcTemplate jdbc;
    private final OutboxStore outbox;
    private final Counter succeeded;
    private final Counter failed;
    private final Counter cancelled;
    private final Counter refunded;

    PaymentTransactions(JdbcTemplate jdbc, OutboxStore outbox, MeterRegistry meters) {
        this.jdbc = jdbc;
        this.outbox = outbox;
        this.succeeded = meters.counter("bazaar.payment.results", "result", "succeeded");
        this.failed = meters.counter("bazaar.payment.results", "result", "failed");
        this.cancelled = meters.counter("bazaar.payment.results", "result", "cancelled");
        this.refunded = meters.counter("bazaar.payment.results", "result", "refunded");
    }

    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.REQUIRES_NEW)
    public CreateOutcome create(
            PaymentAccess access,
            String key,
            String hash,
            UUID orderId,
            BigDecimal amount,
            String currency,
            String method,
            Instant now) {
        PaymentRow existing = findByKey(key);
        if (existing != null) {
            return new CreateOutcome(replay(access, key, hash), false);
        }
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO payment (
                    id, order_id, payer_id, amount, currency, status,
                    idempotency_key, request_hash, created_at, updated_at, method)
                VALUES (?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, ?)
                """, id, orderId, access.subject(), amount, currency, key, hash,
                Timestamp.from(now), Timestamp.from(now), method == null ? "CARD" : method);
        attempt(id, "CREATE", "PENDING", now);
        return new CreateOutcome(load(id), true);
    }

    @Transactional(readOnly = true)
    public PaymentResponse replay(PaymentAccess access, String key, String hash) {
        PaymentRow existing = findByKey(key);
        if (existing == null || !existing.payerId().equals(access.subject()) || !existing.requestHash().equals(hash)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Idempotency key is already in use.");
        }
        return load(existing.id());
    }

    @Transactional(readOnly = true)
    public PaymentResponse get(PaymentAccess access, UUID id) {
        PaymentRow row = required(id);
        if (!row.payerId().equals(access.subject()) && !access.staff()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot read this payment.");
        }
        return load(id);
    }

    @Transactional(readOnly = true)
    public StaffPaymentPage monitor(int page, int size, String query) {
        String where = "";
        List<Object> args = new java.util.ArrayList<>();
        if (query != null) {
            String like = "%" + query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
            where = " WHERE id::text ILIKE ? ESCAPE '\\' OR order_id::text ILIKE ? ESCAPE '\\' OR payer_id ILIKE ? ESCAPE '\\' OR status ILIKE ? ESCAPE '\\'";
            args.add(like);
            args.add(like);
            args.add(like);
            args.add(like);
        }
        long total = jdbc.queryForObject("SELECT COUNT(*) FROM payment" + where, Long.class, args.toArray());
        List<Object> pageArgs = new java.util.ArrayList<>(args);
        pageArgs.add(size);
        pageArgs.add(page * (long) size);
        List<PaymentSummary> items = jdbc.query("""
                SELECT id, order_id, payer_id, amount, currency, status, created_at, updated_at
                FROM payment
                """ + where + """
                ORDER BY created_at DESC
                LIMIT ? OFFSET ?
                """, (rs, n) -> new PaymentSummary(
                        rs.getObject("id", UUID.class),
                        rs.getObject("order_id", UUID.class),
                        rs.getString("payer_id"),
                        rs.getBigDecimal("amount"),
                        rs.getString("currency").trim(),
                        rs.getString("status"),
                        rs.getTimestamp("created_at").toInstant(),
                        rs.getTimestamp("updated_at").toInstant()),
                pageArgs.toArray());
        int pages = total == 0 ? 0 : (int) ((total + size - 1) / size);
        return new StaffPaymentPage(items, page, size, total, pages);
    }

    @Transactional
    public PaymentResponse change(PaymentAccess access, UUID id, String status, String attemptType, Instant now) {
        PaymentRow current = required(id);
        if (!current.payerId().equals(access.subject()) && !access.admin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot change this payment.");
        }
        if (status.equals(current.status())) {
            return load(id);
        }
        if (!"PENDING".equals(current.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This payment can no longer change.");
        }
        int changed = jdbc.update("""
                UPDATE payment
                SET status = ?, updated_at = ?
                WHERE id = ? AND status = 'PENDING'
                """, status, Timestamp.from(now), id);
        if (changed == 1) {
            attempt(id, attemptType, status, now);
            result(status).increment();
            outbox.add(eventType(status), "payment", id.toString(), id, java.util.Map.of(
                    "orderId", current.orderId().toString(),
                    "customerId", current.payerId(),
                    "amount", current.amount().toPlainString(),
                    "currency", current.currency(),
                    "status", status), now);
        }
        PaymentRow latest = required(id);
        if (!status.equals(latest.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This payment can no longer change.");
        }
        return load(id);
    }

    @Transactional
    public boolean refund(PaymentAccess access, UUID id, Instant now) {
        PaymentRow current = required(id);
        if (!current.payerId().equals(access.subject()) && !access.admin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot change this payment.");
        }
        if ("REFUNDED".equals(current.status())) {
            return false;
        }
        if (!"SUCCEEDED".equals(current.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This payment can no longer change.");
        }
        int changed = jdbc.update("""
                UPDATE payment
                SET status = 'REFUNDED', updated_at = ?
                WHERE id = ? AND status = 'SUCCEEDED'
                """, Timestamp.from(now), id);
        if (changed == 1) {
            attempt(id, "REFUND", "REFUNDED", now);
            refunded.increment();
            outbox.add("payment.refunded", "payment", id.toString(), id, java.util.Map.of(
                    "orderId", current.orderId().toString(),
                    "customerId", current.payerId(),
                    "amount", current.amount().toPlainString(),
                    "currency", current.currency(),
                    "status", "REFUNDED"), now);
        }
        return changed == 1;
    }

    private Counter result(String status) {
        return switch (status) {
            case "SUCCEEDED" -> succeeded;
            case "FAILED" -> failed;
            case "CANCELLED" -> cancelled;
            default -> cancelled;
        };
    }

    private static String eventType(String status) {
        return switch (status) {
            case "SUCCEEDED" -> "payment.succeeded";
            case "FAILED" -> "payment.failed";
            case "CANCELLED" -> "payment.cancelled";
            default -> "payment." + status.toLowerCase(java.util.Locale.ROOT);
        };
    }

    private PaymentRow required(UUID id) {
        PaymentRow row = findById(id);
        if (row == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment was not found.");
        }
        return row;
    }

    private PaymentResponse load(UUID id) {
        PaymentRow row = required(id);
        List<AttemptResponse> attempts = jdbc.query("""
                SELECT id, attempt_type, result_status, created_at
                FROM payment_attempt
                WHERE payment_id = ?
                ORDER BY created_at, id
                """, (rs, n) -> new AttemptResponse(
                        rs.getObject("id", UUID.class),
                        rs.getString("attempt_type"),
                        rs.getString("result_status"),
                        rs.getTimestamp("created_at").toInstant()),
                id);
        String method = jdbc.queryForObject("SELECT method FROM payment WHERE id = ?", String.class, id);
        return new PaymentResponse(
                row.id(),
                row.orderId(),
                row.payerId(),
                row.amount(),
                row.currency(),
                row.status(),
                attempts,
                row.createdAt(),
                row.updatedAt(),
                method);
    }

    /** Stores the gateway event. A repeated event id does nothing. */
    @Transactional
    public boolean noteWebhook(String eventId, UUID paymentId, String status, Instant now) {
        int inserted = jdbc.update("""
                INSERT INTO payment_webhook (event_id, payment_id, status, created_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT (event_id) DO NOTHING
                """, eventId, paymentId, status, Timestamp.from(now));
        return inserted == 1;
    }

    /**
     * Applies a gateway callback only while the payment is still pending. A repeated event id
     * returns the saved result and does not add another attempt.
     */
    @Transactional
    public WebhookResult acceptWebhook(String eventId, UUID paymentId, String status, Instant now) {
        Integer seen = jdbc.queryForObject(
                "SELECT COUNT(*) FROM payment_webhook WHERE event_id = ?", Integer.class, eventId);
        if (seen != null && seen > 0) {
            return new WebhookResult(required(paymentId).status(), false, true);
        }
        PaymentRow current = required(paymentId);
        GatewayWebhook.Decision decision = GatewayWebhook.decide(current.status(), status, false);
        boolean applied = false;
        if (decision == GatewayWebhook.Decision.APPLY) {
            int changed = jdbc.update("""
                    UPDATE payment SET status = ?, updated_at = ? WHERE id = ? AND status = 'PENDING'
                    """, status, Timestamp.from(now), paymentId);
            if (changed == 1) {
                attempt(paymentId, "WEBHOOK", status, now);
                result(status).increment();
                applied = true;
                outbox.add(eventType(status), "payment", paymentId.toString(), paymentId, java.util.Map.of(
                        "orderId", current.orderId().toString(),
                        "customerId", current.payerId(),
                        "amount", current.amount().toPlainString(),
                        "currency", current.currency(),
                        "status", status), now);
            }
        }
        noteWebhook(eventId, paymentId, status, now);
        return new WebhookResult(required(paymentId).status(), applied, false);
    }

    public record WebhookResult(String status, boolean applied, boolean replay) {
    }

    private PaymentRow findByKey(String key) {
        List<PaymentRow> rows = jdbc.query("""
                SELECT id, order_id, payer_id, amount, currency, status, request_hash, created_at, updated_at
                FROM payment
                WHERE idempotency_key = ?
                """, this::row, key);
        return rows.isEmpty() ? null : rows.getFirst();
    }

    private PaymentRow findById(UUID id) {
        List<PaymentRow> rows = jdbc.query("""
                SELECT id, order_id, payer_id, amount, currency, status, request_hash, created_at, updated_at
                FROM payment
                WHERE id = ?
                """, this::row, id);
        return rows.isEmpty() ? null : rows.getFirst();
    }

    private PaymentRow row(java.sql.ResultSet rs, int ignored) throws java.sql.SQLException {
        return new PaymentRow(
                rs.getObject("id", UUID.class),
                rs.getObject("order_id", UUID.class),
                rs.getString("payer_id"),
                rs.getBigDecimal("amount"),
                rs.getString("currency").trim(),
                rs.getString("status"),
                rs.getString("request_hash"),
                rs.getTimestamp("created_at").toInstant(),
                rs.getTimestamp("updated_at").toInstant());
    }

    private void attempt(UUID paymentId, String type, String result, Instant now) {
        jdbc.update("""
                INSERT INTO payment_attempt (id, payment_id, attempt_type, result_status, created_at)
                VALUES (?, ?, ?, ?, ?)
                """, UUID.randomUUID(), paymentId, type, result, Timestamp.from(now));
    }

    private record PaymentRow(
            UUID id,
            UUID orderId,
            String payerId,
            BigDecimal amount,
            String currency,
            String status,
            String requestHash,
            Instant createdAt,
            Instant updatedAt) {
    }
}
