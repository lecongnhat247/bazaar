package com.bazaar.order.api;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bazaar.order.cart.CustomerCart;
import com.bazaar.order.checkout.OrderAccess;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/orders/cart")
public class CartController {

    private final CustomerCart carts;

    public CartController(CustomerCart carts) {
        this.carts = carts;
    }

    @GetMapping
    public CustomerCart.CartDocument get(@AuthenticationPrincipal Jwt jwt) {
        return carts.get(OrderAccess.from(jwt).subject());
    }

    @PutMapping
    public CustomerCart.CartDocument save(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CartRequest request) {
        return carts.save(OrderAccess.from(jwt).subject(), request);
    }
}
