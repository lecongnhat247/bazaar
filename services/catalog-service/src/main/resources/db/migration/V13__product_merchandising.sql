-- Sale price, rating, and review count live on the product. Stock does not.
-- The selling price of the lamp and the cotton shirt stays as it was.

ALTER TABLE product
    ADD COLUMN compare_at_price NUMERIC(19, 2),
    ADD COLUMN rating NUMERIC(2, 1),
    ADD COLUMN review_count INT NOT NULL DEFAULT 0;

ALTER TABLE product
    ADD CONSTRAINT product_compare_at_price_check CHECK (compare_at_price IS NULL OR compare_at_price > 0),
    ADD CONSTRAINT product_rating_check CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
    ADD CONSTRAINT product_review_count_check CHECK (review_count >= 0);

UPDATE product AS product
SET compare_at_price = offer.compare_at_price,
    rating = offer.rating,
    review_count = offer.review_count
FROM (
    VALUES
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1001'::uuid, 32.00::numeric, 4.6::numeric, 28),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1002'::uuid, 26.00::numeric, 4.2::numeric, 17),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1004'::uuid, 16.00::numeric, 4.8::numeric, 41),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1005'::uuid, NULL::numeric, 4.4::numeric, 12),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1006'::uuid, 36.00::numeric, 4.7::numeric, 9),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1007'::uuid, NULL::numeric, 4.5::numeric, 22),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1008'::uuid, 24.00::numeric, 4.3::numeric, 15),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1009'::uuid, NULL::numeric, 4.0::numeric, 6),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1010'::uuid, 32.00::numeric, 4.1::numeric, 11),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1011'::uuid, 54.00::numeric, 4.7::numeric, 19),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1012'::uuid, NULL::numeric, 4.2::numeric, 8),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1014'::uuid, 34.00::numeric, 4.6::numeric, 14),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1015'::uuid, 21.00::numeric, 4.9::numeric, 33),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1016'::uuid, 24.00::numeric, 4.4::numeric, 18),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1017'::uuid, NULL::numeric, 4.3::numeric, 7),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1018'::uuid, 85.00::numeric, 4.8::numeric, 26),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1019'::uuid, NULL::numeric, 4.5::numeric, 10),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101a'::uuid, NULL::numeric, 4.0::numeric, 5),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101b'::uuid, 15.00::numeric, 4.1::numeric, 13),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101c'::uuid, 12.00::numeric, 4.6::numeric, 21),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101d'::uuid, NULL::numeric, 4.4::numeric, 16),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101e'::uuid, 16.00::numeric, 4.7::numeric, 24),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1020'::uuid, 39.00::numeric, 4.5::numeric, 9),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1021'::uuid, 62.00::numeric, 4.8::numeric, 31),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1022'::uuid, 98.00::numeric, 4.6::numeric, 20),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1024'::uuid, NULL::numeric, 4.2::numeric, 4),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1025'::uuid, 22.00::numeric, 4.3::numeric, 12),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1027'::uuid, NULL::numeric, 4.9::numeric, 37),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1028'::uuid, 48.00::numeric, 4.4::numeric, 8),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d102a'::uuid, 24.00::numeric, 4.1::numeric, 19),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d102b'::uuid, NULL::numeric, 4.0::numeric, 6),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d102c'::uuid, 70.00::numeric, 4.7::numeric, 44),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d102d'::uuid, NULL::numeric, 4.5::numeric, 11),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d102e'::uuid, 40.00::numeric, 4.2::numeric, 15),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d102f'::uuid, 10.00::numeric, 4.8::numeric, 52),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1030'::uuid, NULL::numeric, 4.3::numeric, 7),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1032'::uuid, 64.00::numeric, 4.6::numeric, 18),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1034'::uuid, 49.00::numeric, 4.4::numeric, 9)
) AS offer(id, compare_at_price, rating, review_count)
WHERE product.id = offer.id;
