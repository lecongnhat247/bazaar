-- Richer facts for the seeded catalog. Price, stock, and status stay as they are.
-- Attributes are stored on the product row. Screens read them from this table.

UPDATE product
SET description = 'A small lamp for a desk. The shade tilts, and the weighted base stays put beside a keyboard. It uses a warm bulb and a short cord.',
    attributes = '{"color":"white","material":"steel and linen","use":"desk"}'::jsonb,
    updated_at = TIMESTAMPTZ '2026-12-15 00:00:00+00'
WHERE id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1001';

UPDATE product
SET description = 'A plain cotton shirt with a soft collar and a straight hem. It is cut for everyday wear and washes in cold water.',
    attributes = '{"material":"cotton","color":"undyed","fit":"straight"}'::jsonb,
    updated_at = TIMESTAMPTZ '2026-12-15 00:00:00+00'
WHERE id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1002';

UPDATE product
SET description = 'A pocket radio with a dial tuner and a single speaker. It stays a draft until a seller publishes it.',
    attributes = '{"power":"battery","band":"FM","finish":"charcoal"}'::jsonb,
    updated_at = TIMESTAMPTZ '2026-12-15 00:00:00+00'
WHERE id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1003';

UPDATE product
SET description = 'A stoneware mug that holds about 300 ml. The handle stays cool enough to lift, and the glaze is matte.',
    attributes = '{"material":"stoneware","capacity":"300 ml","color":"clay"}'::jsonb,
    updated_at = TIMESTAMPTZ '2026-12-15 00:00:00+00'
WHERE id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1004';

UPDATE product
SET description = 'A light linen throw for a chair or the foot of a bed. The weave is loose and the edges are hemmed.',
    attributes = '{"material":"linen","color":"sage","size":"130 x 170 cm"}'::jsonb,
    updated_at = TIMESTAMPTZ '2026-12-15 00:00:00+00'
WHERE id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1005';

UPDATE product
SET description = 'A small oak tray for a desk or a bedside table. The rim is low and the grain is left visible.',
    attributes = '{"material":"oak","finish":"oil","size":"28 x 18 cm"}'::jsonb,
    updated_at = TIMESTAMPTZ '2026-12-15 00:00:00+00'
WHERE id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1006';

UPDATE product
SET description = 'A short wool scarf for cool weather, with plain ends and no fringe. It folds small enough for a bag.',
    attributes = '{"material":"wool","color":"rust","length":"150 cm"}'::jsonb,
    updated_at = TIMESTAMPTZ '2026-12-15 00:00:00+00'
WHERE id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1007';

UPDATE product
SET description = 'A heavy canvas bag with two shoulder straps and an open top. The base is flat so it stands on its own.',
    attributes = '{"material":"canvas","color":"sand","straps":"two"}'::jsonb,
    updated_at = TIMESTAMPTZ '2026-12-15 00:00:00+00'
WHERE id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1008';

UPDATE product
SET description = 'A wind-up timer with a sixty-minute dial and a single bell. It needs no battery.',
    attributes = '{"power":"mechanical","range":"60 minutes","finish":"cream"}'::jsonb,
    updated_at = TIMESTAMPTZ '2026-12-15 00:00:00+00'
WHERE id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1009';

UPDATE product
SET description = 'In-ear earphones with a short cable and a single button. The cable ends in a 3.5 mm plug.',
    attributes = '{"connection":"wired","plug":"3.5 mm","color":"ink"}'::jsonb,
    updated_at = TIMESTAMPTZ '2026-12-15 00:00:00+00'
WHERE id = '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1010';
