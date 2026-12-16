package com.bazaar.order.api;

import java.util.UUID;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record AfterSaleRequest(
        @NotNull @Pattern(regexp = "RETURN|EXCHANGE") String kind,
        @NotNull UUID productId,
        @NotNull @Min(1) @Max(100) Integer quantity,
        UUID replacementProductId,
        @Size(max = 200) String note) {
}
