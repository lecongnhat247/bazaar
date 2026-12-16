package com.bazaar.payment.api;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Local shared secret for the simulated gateway. It is not a card-processor signature. */
@Component
public class GatewayToken {

    private final String expected;

    public GatewayToken(@Value("${bazaar.payment.gateway-token}") String expected) {
        this.expected = expected;
    }

    public boolean matches(String presented) {
        if (presented == null) {
            return false;
        }
        byte[] left = presented.getBytes(StandardCharsets.UTF_8);
        byte[] right = expected.getBytes(StandardCharsets.UTF_8);
        return left.length == right.length && MessageDigest.isEqual(left, right);
    }
}
