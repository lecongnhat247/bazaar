-- One product for the shop flash sale. The campaign price lives in inventory.
-- The lamp and the shirt are not in this statement.

INSERT INTO product (
    id, seller_id, category_id, name, description, sku, price, currency, status, attributes,
    created_at, updated_at, brand
) VALUES (
    '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1035',
    '11111111-1111-4111-8111-111111111111',
    '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d0003',
    'Canvas sale tote',
    'A canvas tote held for a short campaign. The campaign price and the remaining units are stored with the stock, not in this description.',
    'FASH-SALE-TOTE',
    24.00,
    'USD',
    'ACTIVE',
    '{"material":"canvas","color":"sand","size":"one"}'::jsonb,
    clock_timestamp(),
    clock_timestamp(),
    'Marketday'
);

INSERT INTO product_image (id, product_id, url, alt_text, position) VALUES
    ('8f1c2a10-6b3e-4a1d-9c20-1a0b0c0d1035', '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1035', '/media/canvas-tote.svg', 'Canvas sale tote', 0);
