package com.bazaar.order.api;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record AfterSaleDecision(@NotNull @Pattern(regexp = "ACCEPTED|REJECTED") String status) {
}
