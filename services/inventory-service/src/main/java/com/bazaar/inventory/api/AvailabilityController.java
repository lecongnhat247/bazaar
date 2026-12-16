package com.bazaar.inventory.api;

import java.util.List;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.bazaar.inventory.stock.AvailabilityResponse;
import com.bazaar.inventory.stock.InventoryService;

@RestController
@RequestMapping("/api/v1/inventory/availability")
public class AvailabilityController {

    private final InventoryService inventory;

    public AvailabilityController(InventoryService inventory) {
        this.inventory = inventory;
    }

    @GetMapping
    public List<AvailabilityResponse> list(@RequestParam(required = false) List<UUID> ids) {
        return inventory.availability(ids);
    }
}
