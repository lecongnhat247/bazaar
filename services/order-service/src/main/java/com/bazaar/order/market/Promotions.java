package com.bazaar.order.market;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.bazaar.order.market.PromotionRules.LineView;
import com.bazaar.order.market.PromotionRules.OfferView;
import com.bazaar.order.market.PromotionRules.Priced;

@Service
public class Promotions {

    private final JdbcTemplate jdbc;

    public Promotions(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record OfferCard(
            UUID id,
            String name,
            String kind,
            UUID productId,
            List<UUID> bundleProductIds,
            BigDecimal percent,
            Integer buyQuantity,
            String currency,
            Instant startsAt,
            Instant endsAt) {
    }

    public record ShippingCard(BigDecimal fee, BigDecimal freeThreshold, String currency) {
    }

    public record GiftCardView(String code, BigDecimal balance, String currency) {
    }

    public record CouponCard(
            String code,
            String discountType,
            BigDecimal percent,
            BigDecimal fixedAmount,
            BigDecimal minSubtotal,
            Instant endsAt) {
    }

    public record ProviderCard(
            String code,
            String name,
            BigDecimal fee,
            BigDecimal freeThreshold,
            int minDays,
            int maxDays,
            String currency) {
    }

    public record Catalog(
            List<CouponCard> coupons,
            List<OfferCard> offers,
            ShippingCard shipping,
            List<GiftCardView> giftCards,
            List<ProviderCard> providers) {
    }

    public record LoyaltyView(int points, int lifetimePoints, String tier, String referralCode) {
    }

    public record Quote(
            BigDecimal offerDiscount,
            String offerLabel,
            BigDecimal shippingFee,
            String giftCardCode,
            BigDecimal giftCardAmount,
            int pointsRedeemed,
            String referralCode,
            BigDecimal payable,
            List<BigDecimal> offerPerLine,
            String shippingProvider,
            int minDays,
            int maxDays) {
    }

    @Transactional(readOnly = true)
    public Catalog catalog(Instant now) {
        List<OfferCard> offers = jdbc.query("""
                SELECT id, name, kind, product_id, bundle_product_ids, percent, buy_quantity, currency, starts_at, ends_at
                FROM shop_offer
                WHERE status = 'ACTIVE' AND starts_at <= ? AND ends_at > ?
                ORDER BY name
                """, (rs, row) -> new OfferCard(
                        rs.getObject("id", UUID.class),
                        rs.getString("name"),
                        rs.getString("kind"),
                        rs.getObject("product_id", UUID.class),
                        ids(rs),
                        rs.getBigDecimal("percent"),
                        (Integer) rs.getObject("buy_quantity"),
                        rs.getString("currency").trim(),
                        rs.getTimestamp("starts_at").toInstant(),
                        rs.getTimestamp("ends_at").toInstant()),
                Timestamp.from(now), Timestamp.from(now));
        List<ShippingCard> rules = jdbc.query(
                "SELECT fee, free_threshold, currency FROM shipping_rule WHERE id = 1",
                (rs, row) -> new ShippingCard(rs.getBigDecimal("fee"), rs.getBigDecimal("free_threshold"), rs.getString("currency").trim()));
        List<GiftCardView> cards = jdbc.query(
                "SELECT code, balance, currency FROM gift_card WHERE balance > 0 ORDER BY code",
                (rs, row) -> new GiftCardView(rs.getString("code"), rs.getBigDecimal("balance"), rs.getString("currency").trim()));
        List<CouponCard> coupons = jdbc.query("""
                SELECT code, discount_type, percent, fixed_amount, min_subtotal, ends_at
                FROM coupon
                WHERE status = 'ACTIVE' AND starts_at <= ? AND ends_at > ?
                ORDER BY code
                """, (rs, row) -> new CouponCard(
                        rs.getString("code"),
                        rs.getString("discount_type"),
                        rs.getBigDecimal("percent"),
                        rs.getBigDecimal("fixed_amount"),
                        rs.getBigDecimal("min_subtotal"),
                        rs.getTimestamp("ends_at").toInstant()),
                Timestamp.from(now), Timestamp.from(now));
        ShippingCard shipping = rules.isEmpty() ? new ShippingCard(BigDecimal.ZERO.setScale(2), new BigDecimal("0.01"), "USD") : rules.getFirst();
        return new Catalog(coupons, offers, shipping, cards, providers());
    }

    @Transactional(readOnly = true)
    public ProviderCard provider(String code) {
        String chosen = code == null || code.isBlank() ? "shop-desk" : code;
        List<ProviderCard> found = jdbc.query("""
                SELECT code, name, fee, free_threshold, min_days, max_days, currency
                FROM shipping_provider WHERE code = ? AND active
                """, (rs, row) -> provider(rs), chosen);
        if (found.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Shipping choice is not available.");
        }
        return found.getFirst();
    }

    @Transactional
    public LoyaltyView loyalty(String customerId) {
        String code = referralCode(customerId);
        jdbc.update("""
                INSERT INTO loyalty_account (customer_id, points, lifetime_points, referral_code)
                VALUES (?, 0, 0, ?)
                ON CONFLICT (customer_id) DO NOTHING
                """, customerId, code);
        return jdbc.queryForObject("""
                SELECT points, lifetime_points, referral_code FROM loyalty_account WHERE customer_id = ?
                """, (rs, row) -> new LoyaltyView(
                        rs.getInt("points"),
                        rs.getInt("lifetime_points"),
                        PromotionRules.tier(rs.getInt("lifetime_points")),
                        rs.getString("referral_code")),
                customerId);
    }

    @Transactional
    public Quote quote(
            List<LineView> views,
            String currency,
            boolean campaign,
            BigDecimal couponDiscount,
            Instant now,
            String customerId,
            String giftCardCode,
            boolean usePoints,
            String referralCode,
            String providerCode) {
        List<OfferView> offers = loadOffers(now);
        ProviderCard provider = provider(providerCode);
        long fee = currency.equals(provider.currency()) ? PromotionRules.cents(provider.fee()) : 0;
        long threshold = provider.freeThreshold() == null || !currency.equals(provider.currency())
                ? Long.MAX_VALUE
                : PromotionRules.cents(provider.freeThreshold());
        int balance = pointBalance(customerId, usePoints);
        GiftHold gift = gift(giftCardCode, currency);
        String referral = referral(referralCode, customerId);
        Priced priced = PromotionRules.price(
                views,
                offers,
                campaign,
                PromotionRules.cents(couponDiscount),
                fee,
                threshold,
                usePoints,
                balance,
                gift == null ? null : gift.balanceCents());
        long[] shares = campaign || couponDiscount.signum() > 0 ? new long[views.size()] : PromotionRules.shares(views, offers);
        List<BigDecimal> perLine = new ArrayList<>();
        long listed = 0;
        for (long share : shares) {
            listed += share;
            perLine.add(PromotionRules.money(share));
        }
        if (listed != priced.offerCents() && !perLine.isEmpty()) {
            long drift = listed - priced.offerCents();
            long last = PromotionRules.cents(perLine.getLast()) - drift;
            perLine.set(perLine.size() - 1, PromotionRules.money(Math.max(0, last)));
        }
        return new Quote(
                PromotionRules.money(priced.offerCents()),
                priced.offerLabel(),
                PromotionRules.money(priced.shippingCents()),
                gift == null || priced.giftCardCents() == 0 ? null : gift.code(),
                PromotionRules.money(priced.giftCardCents()),
                priced.pointsRedeemed(),
                referral,
                PromotionRules.money(priced.payableCents()),
                perLine,
                provider.code(),
                provider.minDays(),
                provider.maxDays());
    }

    @Transactional
    public void capture(UUID orderId, String customerId, Quote quote, Instant now) {
        if (quote.giftCardCode() != null && quote.giftCardAmount().signum() > 0) {
            int taken = jdbc.update(
                    "UPDATE gift_card SET balance = balance - ? WHERE code = ? AND balance >= ?",
                    quote.giftCardAmount(), quote.giftCardCode(), quote.giftCardAmount());
            if (taken != 1) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Gift card has no balance.");
            }
            jdbc.update("""
                    INSERT INTO gift_card_use (order_id, code, amount, status) VALUES (?, ?, ?, 'HELD')
                    """, orderId, quote.giftCardCode(), quote.giftCardAmount());
        }
        if (quote.pointsRedeemed() > 0) {
            int taken = jdbc.update(
                    "UPDATE loyalty_account SET points = points - ? WHERE customer_id = ? AND points >= ?",
                    quote.pointsRedeemed(), customerId, quote.pointsRedeemed());
            if (taken != 1) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Not enough points.");
            }
            entry(customerId, orderId, -quote.pointsRedeemed(), "REDEEM", now);
        }
    }

    @Transactional
    public void release(UUID orderId, Instant now) {
        List<GiftUse> uses = jdbc.query(
                "SELECT code, amount FROM gift_card_use WHERE order_id = ? AND status = 'HELD'",
                (rs, row) -> new GiftUse(rs.getString("code"), rs.getBigDecimal("amount")),
                orderId);
        for (GiftUse use : uses) {
            jdbc.update("UPDATE gift_card SET balance = balance + ? WHERE code = ?", use.amount(), use.code());
            jdbc.update("UPDATE gift_card_use SET status = 'RELEASED' WHERE order_id = ?", orderId);
        }
        Integer redeemed = jdbc.queryForObject(
                "SELECT points_redeemed FROM customer_order WHERE id = ?", Integer.class, orderId);
        if (redeemed != null && redeemed > 0) {
            String customerId = jdbc.queryForObject(
                    "SELECT customer_id FROM customer_order WHERE id = ?", String.class, orderId);
            jdbc.update("UPDATE loyalty_account SET points = points + ? WHERE customer_id = ?", redeemed, customerId);
            jdbc.update("UPDATE customer_order SET points_redeemed = 0 WHERE id = ?", orderId);
            entry(customerId, orderId, redeemed, "RETURN", now);
        }
    }

    @Transactional
    public void award(UUID orderId, String customerId, BigDecimal paid, String referralCode, Instant now) {
        int earned = PromotionRules.earnedPoints(paid);
        if (earned > 0) {
            addPoints(customerId, earned);
            entry(customerId, orderId, earned, "EARN", now);
        }
        if (referralCode == null || referralCode.isBlank()) {
            return;
        }
        List<String> owners = jdbc.query(
                "SELECT customer_id FROM loyalty_account WHERE referral_code = ?",
                (rs, row) -> rs.getString("customer_id"),
                referralCode);
        if (owners.isEmpty() || owners.getFirst().equals(customerId)) {
            return;
        }
        Integer prior = jdbc.queryForObject("""
                SELECT COUNT(*) FROM customer_order
                WHERE customer_id = ? AND status = 'CONFIRMED' AND id <> ?
                """, Integer.class, customerId, orderId);
        if (prior != null && prior > 0) {
            return;
        }
        int inserted = jdbc.update("""
                INSERT INTO referral_redemption (referred_id, code, order_id, created_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT (referred_id) DO NOTHING
                """, customerId, referralCode, orderId, Timestamp.from(now));
        if (inserted == 1) {
            addPoints(owners.getFirst(), 100);
            addPoints(customerId, 100);
            entry(owners.getFirst(), orderId, 100, "REFERRAL", now);
            entry(customerId, orderId, 100, "REFERRAL", now);
        }
    }

    private void addPoints(String customerId, int points) {
        String code = referralCode(customerId);
        jdbc.update("""
                INSERT INTO loyalty_account (customer_id, points, lifetime_points, referral_code)
                VALUES (?, ?, ?, ?)
                ON CONFLICT (customer_id) DO UPDATE
                SET points = loyalty_account.points + EXCLUDED.points,
                    lifetime_points = loyalty_account.lifetime_points + EXCLUDED.lifetime_points
                """, customerId, points, points, code);
    }

    private void entry(String customerId, UUID orderId, int points, String reason, Instant now) {
        jdbc.update("""
                INSERT INTO loyalty_entry (id, customer_id, order_id, points, reason, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """, UUID.randomUUID(), customerId, orderId, points, reason, Timestamp.from(now));
    }

    private int pointBalance(String customerId, boolean usePoints) {
        if (!usePoints) {
            return 0;
        }
        List<Integer> points = jdbc.query(
                "SELECT points FROM loyalty_account WHERE customer_id = ? FOR UPDATE",
                (rs, row) -> rs.getInt(1),
                customerId);
        return points.isEmpty() ? 0 : points.getFirst();
    }

    private GiftHold gift(String raw, String currency) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String code = raw.trim().toUpperCase(Locale.ROOT);
        if (!code.matches("[A-Z0-9_-]{3,40}")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Gift card is not valid.");
        }
        List<GiftHold> cards = jdbc.query(
                "SELECT code, balance, currency FROM gift_card WHERE code = ? FOR UPDATE",
                (rs, row) -> new GiftHold(rs.getString("code"), PromotionRules.cents(rs.getBigDecimal("balance")), rs.getString("currency").trim()),
                code);
        if (cards.isEmpty() || !currency.equals(cards.getFirst().currency())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Gift card is not valid.");
        }
        if (cards.getFirst().balanceCents() <= 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Gift card has no balance.");
        }
        return cards.getFirst();
    }

    private String referral(String raw, String customerId) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String code = raw.trim().toUpperCase(Locale.ROOT);
        if (!code.matches("[A-Z0-9_-]{3,40}")) {
            return null;
        }
        if (code.equals(referralCode(customerId))) {
            return null;
        }
        return code;
    }

    private List<ProviderCard> providers() {
        return jdbc.query("""
                SELECT code, name, fee, free_threshold, min_days, max_days, currency
                FROM shipping_provider WHERE active ORDER BY fee, code
                """, (rs, row) -> provider(rs));
    }

    private static ProviderCard provider(ResultSet rs) throws SQLException {
        return new ProviderCard(
                rs.getString("code"),
                rs.getString("name"),
                rs.getBigDecimal("fee"),
                rs.getBigDecimal("free_threshold"),
                rs.getInt("min_days"),
                rs.getInt("max_days"),
                rs.getString("currency").trim());
    }

    private List<OfferView> loadOffers(Instant now) {
        return jdbc.query("""
                SELECT name, kind, product_id, bundle_product_ids, percent, buy_quantity
                FROM shop_offer
                WHERE status = 'ACTIVE' AND starts_at <= ? AND ends_at > ?
                """, (rs, row) -> new OfferView(
                        rs.getString("name"),
                        rs.getString("kind"),
                        rs.getObject("product_id", UUID.class),
                        ids(rs),
                        rs.getBigDecimal("percent"),
                        rs.getObject("buy_quantity") == null ? 0 : rs.getInt("buy_quantity")),
                Timestamp.from(now), Timestamp.from(now));
    }

    private static List<UUID> ids(ResultSet rs) throws SQLException {
        java.sql.Array array = rs.getArray("bundle_product_ids");
        if (array == null) {
            return List.of();
        }
        Object raw = array.getArray();
        if (raw instanceof UUID[] values) {
            return List.of(values);
        }
        Object[] values = (Object[]) raw;
        List<UUID> ids = new ArrayList<>();
        for (Object value : values) {
            ids.add(value instanceof UUID uuid ? uuid : UUID.fromString(value.toString()));
        }
        return List.copyOf(ids);
    }

    static String referralCode(String customerId) {
        String compact = customerId.replace("-", "").toUpperCase(Locale.ROOT);
        return ("R" + compact).substring(0, Math.min(12, 1 + compact.length()));
    }

    private record GiftHold(String code, long balanceCents, String currency) {
    }

    private record GiftUse(String code, BigDecimal amount) {
    }
}
