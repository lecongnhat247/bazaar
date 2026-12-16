-- Published shipping choices. The fee is calculated here. No carrier is asked for a rate.

CREATE TABLE shipping_provider (
    code VARCHAR(32) PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    fee NUMERIC(19, 2) NOT NULL CHECK (fee >= 0),
    free_threshold NUMERIC(19, 2) CHECK (free_threshold IS NULL OR free_threshold > 0),
    min_days INTEGER NOT NULL CHECK (min_days >= 0),
    max_days INTEGER NOT NULL CHECK (max_days >= min_days),
    currency CHAR(3) NOT NULL,
    active BOOLEAN NOT NULL
);

INSERT INTO shipping_provider (code, name, fee, free_threshold, min_days, max_days, currency, active) VALUES
    ('shop-desk', 'Shop desk', 5.00, 40.00, 2, 4, 'USD', TRUE),
    ('local-courier', 'Local courier', 8.00, 75.00, 1, 2, 'USD', TRUE),
    ('pickup', 'Store pickup', 0.00, NULL, 0, 1, 'USD', TRUE);

ALTER TABLE customer_order
    ADD COLUMN payment_method VARCHAR(20) NOT NULL DEFAULT 'CARD',
    ADD COLUMN shipping_provider VARCHAR(32) NOT NULL DEFAULT 'shop-desk',
    ADD COLUMN delivery_from DATE,
    ADD COLUMN delivery_to DATE;

ALTER TABLE customer_order
    ADD CONSTRAINT customer_order_payment_method_chk
        CHECK (payment_method IN ('CARD', 'WALLET', 'BANK_TRANSFER', 'COD')),
    ADD CONSTRAINT customer_order_shipping_provider_fk
        FOREIGN KEY (shipping_provider) REFERENCES shipping_provider (code);
