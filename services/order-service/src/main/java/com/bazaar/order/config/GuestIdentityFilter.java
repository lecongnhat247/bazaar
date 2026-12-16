package com.bazaar.order.config;

import java.io.IOException;
import java.util.regex.Pattern;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.web.filter.OncePerRequestFilter;

/**
 * A guest is a browser cookie, not a Keycloak user. The order service still prices the checkout.
 * A request with a bearer token keeps the signed-in subject and ignores the guest id.
 */
public class GuestIdentityFilter extends OncePerRequestFilter {

    private static final Pattern UUID = Pattern.compile(
            "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$");

    static boolean customerRoute(HttpServletRequest request) {
        String path = request.getRequestURI();
        String method = request.getMethod();
        if ("POST".equals(method) && "/api/v1/orders/checkout".equals(path)) {
            return true;
        }
        if ("GET".equals(method) && "/api/v1/orders".equals(path)) {
            return true;
        }
        if ("GET".equals(method) && "/api/v1/orders/loyalty".equals(path)) {
            return true;
        }
        if ("GET".equals(method) && orderId(path)) {
            return true;
        }
        if ("GET".equals(method) && path.startsWith("/api/v1/orders/") && path.endsWith("/invoice")
                && orderId(path.substring(0, path.length() - "/invoice".length()))) {
            return true;
        }
        if ("POST".equals(method) && path.startsWith("/api/v1/orders/") && path.endsWith("/after-sales")
                && orderId(path.substring(0, path.length() - "/after-sales".length()))) {
            return true;
        }
        if ("GET".equals(method) && path.startsWith("/api/v1/orders/") && path.endsWith("/after-sales")
                && orderId(path.substring(0, path.length() - "/after-sales".length()))) {
            return true;
        }
        return "POST".equals(method) && path.startsWith("/api/v1/orders/") && path.endsWith("/cancel") && orderId(path.substring(0, path.length() - "/cancel".length()));
    }

    private static boolean orderId(String path) {
        String prefix = "/api/v1/orders/";
        if (!path.startsWith(prefix) || path.length() != prefix.length() + 36) {
            return false;
        }
        return UUID.matcher(path.substring(prefix.length())).matches();
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (!customerRoute(request)) {
            chain.doFilter(request, response);
            return;
        }
        String authorization = request.getHeader("Authorization");
        if (authorization != null && authorization.startsWith("Bearer ")) {
            chain.doFilter(request, response);
            return;
        }
        String guest = request.getHeader("X-Guest-Id");
        if (guest != null && UUID.matcher(guest).matches()) {
            chain.doFilter(request, response);
            return;
        }
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
    }
}
