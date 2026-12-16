-- Two browse products show the other stock bands. The lamp stays at 10 and the shirt stays at 5.

UPDATE inventory_item
SET available = 0,
    updated_at = TIMESTAMPTZ '2026-12-16 01:00:00+00'
WHERE product_id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101b';

UPDATE inventory_item
SET available = 3,
    updated_at = TIMESTAMPTZ '2026-12-16 01:00:00+00'
WHERE product_id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101a';
