-- Brand is searchable on its own. Attribute text is the stored JSON so a keyword can match a value.

ALTER TABLE product
    ADD COLUMN brand VARCHAR(80),
    ADD COLUMN attribute_text TEXT GENERATED ALWAYS AS (attributes::text) STORED;

UPDATE product AS product
SET brand = offer.brand
FROM (
    VALUES
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1001'::uuid, 'Copperline'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1002'::uuid, 'Plaincloth'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1004'::uuid, 'Kilnware'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1005'::uuid, 'Harbor'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1006'::uuid, 'Fieldnote'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1007'::uuid, 'Northloom'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1008'::uuid, 'Plaincloth'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1009'::uuid, 'Signal'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1010'::uuid, 'Signal'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1011'::uuid, 'Fieldnote'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1012'::uuid, 'Fieldnote'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1013'::uuid, 'Harbor'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1014'::uuid, 'Harbor'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1015'::uuid, 'Kilnware'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1016'::uuid, 'Kilnware'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1017'::uuid, 'Copperline'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1018'::uuid, 'Northloom'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1019'::uuid, 'Kilnware'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101a'::uuid, 'Fieldnote'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101b'::uuid, 'Plaincloth'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101c'::uuid, 'Honeywick'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101d'::uuid, 'Northloom'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101e'::uuid, 'Northloom'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101f'::uuid, 'Plaincloth'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1020'::uuid, 'Tanwork'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1021'::uuid, 'Inkline'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1022'::uuid, 'Ridgewear'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1023'::uuid, 'Plaincloth'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1024'::uuid, 'Harbor'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1025'::uuid, 'Northloom'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1026'::uuid, 'Plaincloth'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1027'::uuid, 'Northloom'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1028'::uuid, 'Tanwork'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1029'::uuid, 'Signal'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d102a'::uuid, 'Signal'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d102b'::uuid, 'Signal'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d102c'::uuid, 'Signal'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d102d'::uuid, 'Signal'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d102e'::uuid, 'Signal'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d102f'::uuid, 'Copperline'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1030'::uuid, 'Signal'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1031'::uuid, 'Signal'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1032'::uuid, 'Signal'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1033'::uuid, 'Signal'),
        ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1034'::uuid, 'Copperline')
) AS offer(id, brand)
WHERE product.id = offer.id;
