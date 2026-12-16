package com.bazaar.order.market;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Prices offers, the flat shipping fee, redeemed points, and a gift card from server-owned
 * numbers. One point is one cent. A checkout keeps at least one cent for the simulated card.
 * A campaign price and a coupon each replace these offers.
 */
public final class PromotionRules {

    private PromotionRules() {
    }

    public record LineView(UUID productId, long lineCents, int quantity) {
    }

    public record OfferView(String name, String kind, UUID productId, List<UUID> bundleIds, BigDecimal percent, int buyQuantity) {
    }

    public record Priced(
            long offerCents,
            String offerLabel,
            long shippingCents,
            int pointsRedeemed,
            long giftCardCents,
            long payableCents) {
    }

    public static Priced price(
            List<LineView> lines,
            List<OfferView> offers,
            boolean campaign,
            long couponCents,
            long shippingFeeCents,
            long freeThresholdCents,
            boolean usePoints,
            int pointBalance,
            Long giftCardBalanceCents) {
        long merchandise = 0;
        for (LineView line : lines) {
            merchandise += line.lineCents();
        }
        long[] shares = campaign || couponCents > 0 ? new long[lines.size()] : shares(lines, offers);
        long offer = 0;
        for (long share : shares) {
            offer += share;
        }
        if (couponCents + offer >= merchandise && merchandise > 0) {
            long allowed = Math.max(0, merchandise - couponCents - 1);
            long over = offer - allowed;
            for (int i = shares.length - 1; i >= 0 && over > 0; i--) {
                long cut = Math.min(shares[i], over);
                shares[i] -= cut;
                over -= cut;
            }
            offer = allowed;
        }
        long after = merchandise - couponCents - offer;
        long shipping = after >= freeThresholdCents ? 0 : shippingFeeCents;
        long payable = after + shipping;
        int points = 0;
        if (usePoints && pointBalance > 0 && payable > 1) {
            points = (int) Math.min(pointBalance, payable - 1);
            payable -= points;
        }
        long gift = 0;
        if (giftCardBalanceCents != null && giftCardBalanceCents > 0 && payable > 1) {
            gift = Math.min(giftCardBalanceCents, payable - 1);
            payable -= gift;
        }
        return new Priced(offer, offer == 0 ? null : offerLabel(lines, offers, campaign, couponCents), shipping, points, gift, payable);
    }

    public static String tier(int lifetimePoints) {
        if (lifetimePoints >= 500) {
            return "GOLD";
        }
        if (lifetimePoints >= 200) {
            return "SILVER";
        }
        return "MEMBER";
    }

    public static int earnedPoints(BigDecimal paid) {
        if (paid == null || paid.signum() <= 0) {
            return 0;
        }
        return paid.setScale(0, RoundingMode.DOWN).intValue();
    }

    public static long offerCents(List<LineView> lines, List<OfferView> offers) {
        long total = 0;
        for (long share : shares(lines, offers)) {
            total += share;
        }
        return total;
    }

    public static long[] shares(List<LineView> lines, List<OfferView> offers) {
        long[] discount = new long[lines.size()];
        List<String> names = new ArrayList<>();
        for (OfferView offer : offers) {
            if ("BOGO".equals(offer.kind())) {
                applyBogo(lines, discount, offer, names);
            }
        }
        for (OfferView offer : offers) {
            if ("BUNDLE".equals(offer.kind())) {
                applyBundle(lines, discount, offer, names);
            }
        }
        for (OfferView offer : offers) {
            if ("AUTOMATIC".equals(offer.kind())) {
                applyAutomatic(lines, discount, offer, names);
            }
        }
        return discount;
    }

    private static String offerLabel(List<LineView> lines, List<OfferView> offers, boolean campaign, long couponCents) {
        if (campaign || couponCents > 0) {
            return null;
        }
        List<String> names = new ArrayList<>();
        long[] discount = new long[lines.size()];
        for (OfferView offer : offers) {
            if ("BOGO".equals(offer.kind())) {
                applyBogo(lines, discount, offer, names);
            }
        }
        for (OfferView offer : offers) {
            if ("BUNDLE".equals(offer.kind())) {
                applyBundle(lines, discount, offer, names);
            }
        }
        for (OfferView offer : offers) {
            if ("AUTOMATIC".equals(offer.kind())) {
                applyAutomatic(lines, discount, offer, names);
            }
        }
        return names.isEmpty() ? null : String.join(", ", names);
    }

    private static void applyBogo(List<LineView> lines, long[] discount, OfferView offer, List<String> names) {
        for (int i = 0; i < lines.size(); i++) {
            LineView line = lines.get(i);
            if (discount[i] != 0 || !offer.productId().equals(line.productId()) || line.quantity() < 1) {
                continue;
            }
            int free = line.quantity() / (offer.buyQuantity() + 1);
            if (free < 1) {
                continue;
            }
            long unit = line.lineCents() / line.quantity();
            long cut = Math.min(line.lineCents(), free * unit);
            if (cut > 0) {
                discount[i] = cut;
                names.add(offer.name());
            }
        }
    }

    private static void applyBundle(List<LineView> lines, long[] discount, OfferView offer, List<String> names) {
        for (UUID required : offer.bundleIds()) {
            boolean present = false;
            for (LineView line : lines) {
                if (required.equals(line.productId()) && line.quantity() > 0) {
                    present = true;
                }
            }
            if (!present) {
                return;
            }
        }
        long eligible = 0;
        List<Integer> indexes = new ArrayList<>();
        for (int i = 0; i < lines.size(); i++) {
            if (discount[i] == 0 && offer.bundleIds().contains(lines.get(i).productId())) {
                indexes.add(i);
                eligible += lines.get(i).lineCents();
            }
        }
        long cut = percent(eligible, offer.percent());
        if (cut <= 0) {
            return;
        }
        share(lines, discount, indexes, eligible, cut);
        names.add(offer.name());
    }

    private static void applyAutomatic(List<LineView> lines, long[] discount, OfferView offer, List<String> names) {
        for (int i = 0; i < lines.size(); i++) {
            LineView line = lines.get(i);
            if (discount[i] != 0 || !offer.productId().equals(line.productId())) {
                continue;
            }
            long cut = percent(line.lineCents(), offer.percent());
            if (cut > 0) {
                discount[i] = Math.min(line.lineCents(), cut);
                names.add(offer.name());
            }
        }
    }

    private static void share(List<LineView> lines, long[] discount, List<Integer> indexes, long eligible, long cut) {
        long left = cut;
        for (int index : indexes) {
            long part = cut * lines.get(index).lineCents() / eligible;
            discount[index] = part;
            left -= part;
        }
        for (int index : indexes) {
            if (left == 0) {
                break;
            }
            if (discount[index] < lines.get(index).lineCents()) {
                discount[index]++;
                left--;
            }
        }
    }

    private static long percent(long cents, BigDecimal percent) {
        if (percent == null) {
            return 0;
        }
        return BigDecimal.valueOf(cents).multiply(percent).divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP).longValueExact();
    }

    public static BigDecimal money(long cents) {
        return BigDecimal.valueOf(cents, 2);
    }

    public static long cents(BigDecimal amount) {
        return amount.setScale(2, RoundingMode.HALF_UP).movePointRight(2).longValueExact();
    }
}
