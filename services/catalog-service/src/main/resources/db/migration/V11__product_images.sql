-- Every product row should point at a file the catalog service actually serves.
-- Products created outside the seed, and the old desk-lamp host, get a stored path.

UPDATE product_image
SET url = '/media/desk-lamp.svg'
WHERE url LIKE '%cdn.localhost%';

INSERT INTO product_image (id, product_id, url, alt_text, position)
SELECT gen_random_uuid(),
       product.id,
       CASE
           WHEN lower(product.name) LIKE '%radio%' THEN '/media/pocket-radio.svg'
           WHEN lower(product.name) LIKE '%lamp%' THEN '/media/desk-lamp.svg'
           WHEN lower(product.name) LIKE '%shirt%' THEN '/media/cotton-shirt.svg'
           WHEN lower(product.name) LIKE '%flash%' THEN '/media/kitchen-timer.svg'
           WHEN lower(product.name) LIKE '%chaos%' THEN '/media/oak-tray.svg'
           WHEN lower(product.name) LIKE '%mug%' THEN '/media/ceramic-mug.svg'
           WHEN lower(product.name) LIKE '%throw%' THEN '/media/linen-throw.svg'
           WHEN lower(product.name) LIKE '%tray%' THEN '/media/oak-tray.svg'
           WHEN lower(product.name) LIKE '%scarf%' THEN '/media/wool-scarf.svg'
           WHEN lower(product.name) LIKE '%tote%' THEN '/media/canvas-tote.svg'
           WHEN lower(product.name) LIKE '%timer%' THEN '/media/kitchen-timer.svg'
           WHEN lower(product.name) LIKE '%earphone%' THEN '/media/wired-earphones.svg'
           ELSE '/media/canvas-tote.svg'
       END,
       product.name,
       0
FROM product
WHERE NOT EXISTS (
    SELECT 1 FROM product_image WHERE product_image.product_id = product.id
);
