package com.bazaar.inventory.stock;

import java.util.UUID;

public record AvailabilityResponse(UUID productId, int available) {
}
