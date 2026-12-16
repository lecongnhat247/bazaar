package com.bazaar.order.api;

import java.time.Clock;
import java.util.List;
import java.util.UUID;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.bazaar.order.checkout.AfterSales;
import com.bazaar.order.checkout.CheckoutOutcome;
import com.bazaar.order.checkout.CheckoutService;
import com.bazaar.order.checkout.OrderResponse;
import com.bazaar.order.checkout.SellerSalesPage;
import com.bazaar.order.checkout.StaffOrderPage;
import com.bazaar.order.market.Promotions;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/orders")
public class OrderController {

    private final CheckoutService checkout;
    private final AfterSales afterSales;
    private final Clock clock;

    public OrderController(CheckoutService checkout, AfterSales afterSales, Clock clock) {
        this.checkout = checkout;
        this.afterSales = afterSales;
        this.clock = clock;
    }

    @PostMapping("/checkout")
    public ResponseEntity<OrderResponse> checkout(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = "X-Guest-Id", required = false) String guestId,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody CheckoutRequest request) {
        CheckoutOutcome outcome = checkout.checkout(
                jwt, guestId, idempotencyKey, request.items(), request.outcome(), request.campaignId(), request.couponCode(),
                request.giftCardCode(), request.usePoints(), request.referralCode(),
                request.paymentMethod(), request.shippingProvider());
        if (outcome.created()) {
            return ResponseEntity.status(201).body(outcome.order());
        }
        return ResponseEntity.ok(outcome.order());
    }

    @GetMapping
    public List<OrderResponse> list(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = "X-Guest-Id", required = false) String guestId) {
        return checkout.list(jwt, guestId);
    }

    @GetMapping("/offers")
    public Promotions.Catalog offers() {
        return checkout.offers();
    }

    @GetMapping("/loyalty")
    public Promotions.LoyaltyView loyalty(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = "X-Guest-Id", required = false) String guestId) {
        return checkout.loyalty(jwt, guestId);
    }

    @GetMapping("/sales")
    public SellerSalesPage sales(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String q) {
        return checkout.sales(jwt, page, size, status, q);
    }

    @GetMapping("/monitor")
    public StaffOrderPage monitor(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String q) {
        return checkout.monitor(jwt, page, size, q);
    }

    @GetMapping("/{id}")
    public OrderResponse get(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = "X-Guest-Id", required = false) String guestId,
            @PathVariable UUID id) {
        return checkout.get(jwt, guestId, id);
    }

    @GetMapping("/{id}/after-sales")
    public List<AfterSales.View> afterSales(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = "X-Guest-Id", required = false) String guestId,
            @PathVariable UUID id) {
        return afterSales.list(checkout.customer(jwt, guestId), id);
    }

    @PostMapping("/{id}/after-sales")
    public ResponseEntity<AfterSales.View> requestAfterSale(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = "X-Guest-Id", required = false) String guestId,
            @PathVariable UUID id,
            @Valid @RequestBody AfterSaleRequest request) {
        AfterSales.View created = afterSales.request(
                checkout.customer(jwt, guestId), id, request.kind(), request.productId(), request.quantity(),
                request.replacementProductId(), request.note(), clock.instant());
        return ResponseEntity.status(201).body(created);
    }

    @GetMapping(value = "/{id}/invoice", produces = MediaType.TEXT_PLAIN_VALUE)
    public String invoice(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = "X-Guest-Id", required = false) String guestId,
            @PathVariable UUID id) {
        return afterSales.invoice(checkout.customer(jwt, guestId), id);
    }

    @PostMapping("/{id}/cancel")
    public OrderResponse cancel(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = "X-Guest-Id", required = false) String guestId,
            @PathVariable UUID id) {
        return checkout.cancel(jwt, guestId, id);
    }
}
