package com.bazaar.order.api;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CartRequest(
        @NotNull @Size(max = 40) List<@Valid CartItem> lines,
        @NotNull @Size(max = 40) List<@Valid CartItem> saved,
        @NotNull @Size(max = 40) List<UUID> selected,
        @Size(max = 40) String couponCode) {

    public record CartItem(@NotNull UUID productId, @Min(1) @Max(100) int quantity) {
    }
}
