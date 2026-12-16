-- Server-priced offers. The browser may send a code or a flag. It never sends an amount.
-- Shipping is one flat shop fee, not a carrier quote. Tax is unchanged.

ALTER TABLE customer_order
    ADD COLUMN offer_discount NUMERIC(19, 2) NOT NULL DEFAULT 0 CHECK (offer_discount >= 0),
    ADD COLUMN shipping_fee NUMERIC(19, 2) NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
    ADD COLUMN gift_card_code VARCHAR(40),
    ADD COLUMN gift_card_amount NUMERIC(19, 2) NOT NULL DEFAULT 0 CHECK (gift_card_amount >= 0),
    ADD COLUMN points_redeemed INTEGER NOT NULL DEFAULT 0 CHECK (points_redeemed >= 0),
    ADD COLUMN referral_code VARCHAR(40);

CREATE TABLE shop_offer (
    id UUID PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    kind VARCHAR(16) NOT NULL CHECK (kind IN ('AUTOMATIC', 'BOGO', 'BUNDLE')),
    product_id UUID,
    bundle_product_ids UUID[],
    percent NUMERIC(5, 2),
    buy_quantity INTEGER,
    currency CHAR(3) NOT NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(10) NOT NULL CHECK (status IN ('ACTIVE', 'DISABLED')),
    CHECK (ends_at > starts_at),
    CHECK (
        (kind = 'AUTOMATIC' AND product_id IS NOT NULL AND percent > 0 AND percent <= 90 AND buy_quantity IS NULL AND bundle_product_ids IS NULL)
        OR (kind = 'BOGO' AND product_id IS NOT NULL AND buy_quantity > 0 AND percent IS NULL AND bundle_product_ids IS NULL)
        OR (kind = 'BUNDLE' AND product_id IS NULL AND percent > 0 AND percent <= 90 AND buy_quantity IS NULL AND bundle_product_ids IS NOT NULL AND cardinality(bundle_product_ids) >= 2)
    )
);

CREATE TABLE shipping_rule (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    currency CHAR(3) NOT NULL,
    fee NUMERIC(19, 2) NOT NULL CHECK (fee >= 0),
    free_threshold NUMERIC(19, 2) NOT NULL CHECK (free_threshold > 0)
);

CREATE TABLE gift_card (
    code VARCHAR(40) PRIMARY KEY,
    currency CHAR(3) NOT NULL,
    balance NUMERIC(19, 2) NOT NULL CHECK (balance >= 0),
    initial_balance NUMERIC(19, 2) NOT NULL CHECK (initial_balance > 0)
);

CREATE TABLE gift_card_use (
    order_id UUID PRIMARY KEY REFERENCES customer_order (id),
    code VARCHAR(40) NOT NULL REFERENCES gift_card (code),
    amount NUMERIC(19, 2) NOT NULL CHECK (amount > 0),
    status VARCHAR(10) NOT NULL CHECK (status IN ('HELD', 'RELEASED'))
);

CREATE TABLE loyalty_account (
    customer_id VARCHAR(64) PRIMARY KEY,
    points INTEGER NOT NULL CHECK (points >= 0),
    lifetime_points INTEGER NOT NULL CHECK (lifetime_points >= 0),
    referral_code VARCHAR(40) NOT NULL UNIQUE
);

CREATE TABLE loyalty_entry (
    id UUID PRIMARY KEY,
    customer_id VARCHAR(64) NOT NULL,
    order_id UUID,
    points INTEGER NOT NULL,
    reason VARCHAR(20) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE referral_redemption (
    referred_id VARCHAR(64) PRIMARY KEY,
    code VARCHAR(40) NOT NULL,
    order_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);

INSERT INTO shipping_rule (id, currency, fee, free_threshold) VALUES (1, 'USD', 5.00, 40.00);

INSERT INTO coupon (
    code, discount_type, percent, fixed_amount, currency, min_subtotal, max_discount, seller_id,
    funded_by, starts_at, ends_at, usage_limit, per_customer_limit, status, created_by, created_at, updated_at
) VALUES (
    'WELCOME10', 'PERCENT', 10.00, NULL, 'USD', 0, NULL, NULL,
    'PLATFORM', clock_timestamp(), clock_timestamp() + INTERVAL '30 days', NULL, 5, 'ACTIVE',
    'seed', clock_timestamp(), clock_timestamp()
);

INSERT INTO shop_offer (id, name, kind, product_id, bundle_product_ids, percent, buy_quantity, currency, starts_at, ends_at, status) VALUES
    ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d4010', 'Mug week', 'AUTOMATIC', '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1004', NULL, 15.00, NULL, 'USD', clock_timestamp(), clock_timestamp() + INTERVAL '30 days', 'ACTIVE'),
    ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d4011', 'Sock pair', 'BOGO', '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d101e', NULL, NULL, 1, 'USD', clock_timestamp(), clock_timestamp() + INTERVAL '30 days', 'ACTIVE'),
    ('8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d4012', 'Mug and bowl', 'BUNDLE', NULL, ARRAY['8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1004'::uuid, '8f1c2a10-6b3e-4a1d-9c20-0a0b0c0d1015'::uuid], 10.00, NULL, 'USD', clock_timestamp(), clock_timestamp() + INTERVAL '30 days', 'ACTIVE');

INSERT INTO gift_card (code, currency, balance, initial_balance) VALUES ('DEMO-25', 'USD', 25.00, 25.00);
