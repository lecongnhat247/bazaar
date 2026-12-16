package com.bazaar.payment.api;

import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record GatewayWebhookRequest(
        @NotBlank @Pattern(regexp = "[A-Za-z0-9._:-]{8,80}") String eventId,
        @NotNull UUID paymentId,
        @NotNull @Pattern(regexp = "SUCCEEDED|FAILED") String status) {
}
