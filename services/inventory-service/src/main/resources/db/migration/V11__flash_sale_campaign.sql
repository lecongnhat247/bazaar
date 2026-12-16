-- Warehouse stock and a campaign quota of 100 for the canvas sale tote.
-- A reservation must pass both. The lamp and the shirt are not in this statement.

INSERT INTO inventory_item (product_id, seller_id, available, reserved, updated_at) VALUES
    ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1035', '11111111-1111-4111-8111-111111111111', 100, 0, clock_timestamp());

INSERT INTO flash_campaign (
    id, seller_id, product_id, price, currency, status, quota, remaining, per_customer_limit,
    starts_at, ends_at, created_at, updated_at
) VALUES (
    '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d3035',
    '11111111-1111-4111-8111-111111111111',
    '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1035',
    9.00,
    'USD',
    'ACTIVE',
    100,
    100,
    1,
    clock_timestamp(),
    clock_timestamp() + INTERVAL '2 days',
    clock_timestamp(),
    clock_timestamp()
);
