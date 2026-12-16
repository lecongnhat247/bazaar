package com.bazaar.order.market;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.bazaar.order.market.PromotionRules.LineView;
import com.bazaar.order.market.PromotionRules.OfferView;
import com.bazaar.order.market.PromotionRules.Priced;

class PromotionRulesTest {

    private static final UUID MUG = UUID.fromString("8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1004");
    private static final UUID BOWL = UUID.fromString("8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1015");
    private static final UUID SOCKS = UUID.fromString("8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101e");

    @Test
    void automaticPercentAndFreeShippingStayOnTheServer() {
        Priced priced = PromotionRules.price(
                List.of(new LineView(MUG, 1200, 1)),
                List.of(automatic()),
                false,
                0,
                500,
                4000,
                false,
                0,
                null);
        assertThat(priced.offerCents()).isEqualTo(180);
        assertThat(priced.shippingCents()).isEqualTo(500);
        assertThat(priced.payableCents()).isEqualTo(1520);
    }

    @Test
    void aHigherProviderKeepsItsFeeUntilItsOwnThreshold() {
        Priced under = PromotionRules.price(List.of(new LineView(MUG, 1200, 1)), List.of(), false, 0, 800, 7500, false, 0, null);
        Priced over = PromotionRules.price(List.of(new LineView(MUG, 8000, 1)), List.of(), false, 0, 800, 7500, false, 0, null);
        Priced pickup = PromotionRules.price(List.of(new LineView(MUG, 1200, 1)), List.of(), false, 0, 0, Long.MAX_VALUE, false, 0, null);
        assertThat(under.shippingCents()).isEqualTo(800);
        assertThat(over.shippingCents()).isZero();
        assertThat(pickup.shippingCents()).isZero();
    }

    @Test
    void merchandiseAtTheThresholdRemovesTheFlatFee() {
        Priced priced = PromotionRules.price(
                List.of(new LineView(MUG, 4000, 1)),
                List.of(),
                false,
                0,
                500,
                4000,
                false,
                0,
                null);
        assertThat(priced.shippingCents()).isZero();
        assertThat(priced.payableCents()).isEqualTo(4000);
    }

    @Test
    void bogoAndBundleDoNotStackOnTheSameLine() {
        long socks = PromotionRules.offerCents(List.of(new LineView(SOCKS, 2500, 2)), List.of(bogo()));
        assertThat(socks).isEqualTo(1250);
        long bundle = PromotionRules.offerCents(
                List.of(new LineView(MUG, 1200, 1), new LineView(BOWL, 1800, 1)),
                List.of(automatic(), bundle()));
        assertThat(bundle).isEqualTo(300);
    }

    @Test
    void aCouponOrCampaignReplacesTheOffer() {
        Priced coupon = PromotionRules.price(
                List.of(new LineView(MUG, 1200, 1)), List.of(automatic()), false, 120, 500, 4000, false, 0, null);
        assertThat(coupon.offerCents()).isZero();
        Priced campaign = PromotionRules.price(
                List.of(new LineView(MUG, 900, 1)), List.of(automatic()), true, 0, 500, 4000, false, 0, null);
        assertThat(campaign.offerCents()).isZero();
    }

    @Test
    void pointsAndAGiftCardLeaveOneCent() {
        Priced priced = PromotionRules.price(
                List.of(new LineView(MUG, 1000, 1)),
                List.of(),
                false,
                0,
                0,
                4000,
                true,
                250,
                25_00L);
        assertThat(priced.pointsRedeemed()).isEqualTo(250);
        assertThat(priced.giftCardCents()).isEqualTo(749);
        assertThat(priced.payableCents()).isEqualTo(1);
    }

    @Test
    void tiersFollowLifetimePoints() {
        assertThat(PromotionRules.tier(0)).isEqualTo("MEMBER");
        assertThat(PromotionRules.tier(200)).isEqualTo("SILVER");
        assertThat(PromotionRules.tier(500)).isEqualTo("GOLD");
        assertThat(PromotionRules.earnedPoints(new BigDecimal("9.80"))).isEqualTo(9);
    }

    private static OfferView automatic() {
        return new OfferView("Mug week", "AUTOMATIC", MUG, List.of(), new BigDecimal("15.00"), 0);
    }

    private static OfferView bogo() {
        return new OfferView("Sock pair", "BOGO", SOCKS, List.of(), null, 1);
    }

    private static OfferView bundle() {
        return new OfferView("Mug and bowl", "BUNDLE", null, List.of(MUG, BOWL), new BigDecimal("10.00"), 0);
    }
}
