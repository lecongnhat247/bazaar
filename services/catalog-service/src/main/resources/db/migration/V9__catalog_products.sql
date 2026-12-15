-- Product name, description, price, and image path live in catalog_db.
-- The files under /media are the bytes for those stored paths.
-- The earlier desk-lamp address pointed at a host that does not exist.

UPDATE product
SET description = 'A small lamp for a desk. The shade tilts, and the base is heavy enough to stay put beside a keyboard.',
    updated_at = TIMESTAMPTZ '2026-12-08 00:00:00+00'
WHERE id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1001';

UPDATE product
SET description = 'A plain cotton shirt with a soft collar and a straight hem.',
    updated_at = TIMESTAMPTZ '2026-12-08 00:00:00+00'
WHERE id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1002';

UPDATE product
SET description = 'A pocket radio with a dial tuner. It stays a draft until a seller publishes it.',
    updated_at = TIMESTAMPTZ '2026-12-08 00:00:00+00'
WHERE id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1003';

UPDATE product_image
SET url = '/media/desk-lamp.svg',
    alt_text = 'Desk lamp'
WHERE id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d2001';

INSERT INTO product (
    id, seller_id, category_id, name, description, sku, price, currency, status, attributes, created_at, updated_at
) VALUES
    (
        '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1004',
        '11111111-1111-4111-8111-111111111111',
        '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d0002',
        'Ceramic mug',
        'A stoneware mug that holds about 300 ml. The handle stays cool enough to lift.',
        'HOME-MUG-1',
        12.00,
        'USD',
        'ACTIVE',
        '{}'::jsonb,
        TIMESTAMPTZ '2026-12-08 00:00:00+00',
        TIMESTAMPTZ '2026-12-08 00:00:00+00'
    ),
    (
        '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1005',
        '11111111-1111-4111-8111-111111111111',
        '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d0002',
        'Linen throw',
        'A light linen throw for a chair or the foot of a bed.',
        'HOME-THROW-1',
        36.00,
        'USD',
        'ACTIVE',
        '{}'::jsonb,
        TIMESTAMPTZ '2026-12-08 00:00:00+00',
        TIMESTAMPTZ '2026-12-08 00:00:00+00'
    ),
    (
        '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1006',
        '11111111-1111-4111-8111-111111111111',
        '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d0002',
        'Oak tray',
        'A small oak tray for a desk or a bedside table.',
        'HOME-TRAY-1',
        28.00,
        'USD',
        'ACTIVE',
        '{}'::jsonb,
        TIMESTAMPTZ '2026-12-08 00:00:00+00',
        TIMESTAMPTZ '2026-12-08 00:00:00+00'
    ),
    (
        '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1007',
        '11111111-1111-4111-8111-111111111111',
        '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d0003',
        'Wool scarf',
        'A short wool scarf for cool weather, with plain ends and no fringe.',
        'FASHION-SCARF-1',
        22.00,
        'USD',
        'ACTIVE',
        '{}'::jsonb,
        TIMESTAMPTZ '2026-12-08 00:00:00+00',
        TIMESTAMPTZ '2026-12-08 00:00:00+00'
    ),
    (
        '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1008',
        '11111111-1111-4111-8111-111111111111',
        '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d0003',
        'Canvas tote',
        'A heavy canvas bag with two shoulder straps and an open top.',
        'FASHION-TOTE-1',
        18.00,
        'USD',
        'ACTIVE',
        '{}'::jsonb,
        TIMESTAMPTZ '2026-12-08 00:00:00+00',
        TIMESTAMPTZ '2026-12-08 00:00:00+00'
    ),
    (
        '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1009',
        '11111111-1111-4111-8111-111111111111',
        '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d0001',
        'Kitchen timer',
        'A wind-up timer with a sixty-minute dial and a single bell.',
        'ELEC-TIMER-1',
        15.00,
        'USD',
        'ACTIVE',
        '{}'::jsonb,
        TIMESTAMPTZ '2026-12-08 00:00:00+00',
        TIMESTAMPTZ '2026-12-08 00:00:00+00'
    ),
    (
        '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1010',
        '11111111-1111-4111-8111-111111111111',
        '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d0001',
        'Wired earphones',
        'In-ear earphones with a short cable and a single button.',
        'ELEC-EAR-1',
        24.00,
        'USD',
        'ACTIVE',
        '{}'::jsonb,
        TIMESTAMPTZ '2026-12-08 00:00:00+00',
        TIMESTAMPTZ '2026-12-08 00:00:00+00'
    );

INSERT INTO product_image (id, product_id, url, alt_text, position) VALUES
    ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d2002', '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1002', '/media/cotton-shirt.svg', 'Cotton shirt', 0),
    ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d2003', '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1003', '/media/pocket-radio.svg', 'Pocket radio', 0),
    ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d2004', '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1004', '/media/ceramic-mug.svg', 'Ceramic mug', 0),
    ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d2005', '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1005', '/media/linen-throw.svg', 'Linen throw', 0),
    ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d2006', '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1006', '/media/oak-tray.svg', 'Oak tray', 0),
    ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d2007', '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1007', '/media/wool-scarf.svg', 'Wool scarf', 0),
    ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d2008', '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1008', '/media/canvas-tote.svg', 'Canvas tote', 0),
    ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d2009', '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1009', '/media/kitchen-timer.svg', 'Kitchen timer', 0),
    ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d2010', '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1010', '/media/wired-earphones.svg', 'Wired earphones', 0);
