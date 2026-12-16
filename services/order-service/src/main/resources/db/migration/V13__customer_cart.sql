-- A signed-in customer's basket. Product ids and quantities only.
-- Prices, tax, and shipping are not stored here. Checkout prices the order.

CREATE TABLE customer_cart (
    customer_id VARCHAR(64) PRIMARY KEY,
    document JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);
