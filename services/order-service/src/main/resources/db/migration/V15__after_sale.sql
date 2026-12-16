-- A customer request to return or exchange one line. The refund amount is computed
-- here from the saved line. Accepting the request does not move the simulated payment
-- and does not put the unit back in stock.

CREATE TABLE after_sale (
    id UUID PRIMARY KEY,
    order_id UUID NOT NULL REFERENCES customer_order (id),
    customer_id VARCHAR(64) NOT NULL,
    seller_id VARCHAR(64) NOT NULL,
    kind VARCHAR(10) NOT NULL CHECK (kind IN ('RETURN', 'EXCHANGE')),
    product_id UUID NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    replacement_product_id UUID,
    refund_amount NUMERIC(19, 2) NOT NULL CHECK (refund_amount >= 0),
    note VARCHAR(200),
    status VARCHAR(12) NOT NULL CHECK (status IN ('REQUESTED', 'ACCEPTED', 'REJECTED')),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CHECK (
        (kind = 'RETURN' AND replacement_product_id IS NULL)
        OR (kind = 'EXCHANGE' AND replacement_product_id IS NOT NULL)
    )
);

CREATE INDEX after_sale_order_idx ON after_sale (order_id, created_at);
