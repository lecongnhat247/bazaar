package com.bazaar.payment.pay;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class GatewayWebhookTest {

    @Test
    void aSeenEventIsAReplayAndAPendingPaymentAppliesOnce() {
        assertThat(GatewayWebhook.decide("SUCCEEDED", "SUCCEEDED", true)).isEqualTo(GatewayWebhook.Decision.REPLAY);
        assertThat(GatewayWebhook.decide("PENDING", "SUCCEEDED", false)).isEqualTo(GatewayWebhook.Decision.APPLY);
        assertThat(GatewayWebhook.decide("SUCCEEDED", "SUCCEEDED", false)).isEqualTo(GatewayWebhook.Decision.ALREADY);
        assertThat(GatewayWebhook.decide("SUCCEEDED", "FAILED", false)).isEqualTo(GatewayWebhook.Decision.IGNORE);
    }
}
