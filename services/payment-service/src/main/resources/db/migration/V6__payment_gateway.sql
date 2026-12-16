-- The method names the simulated instrument. A webhook event is stored once.

ALTER TABLE payment
    ADD COLUMN method VARCHAR(20) NOT NULL DEFAULT 'CARD';

ALTER TABLE payment
    ADD CONSTRAINT payment_method_chk CHECK (method IN ('CARD', 'WALLET', 'BANK_TRANSFER', 'COD'));

CREATE TABLE payment_webhook (
    event_id VARCHAR(80) PRIMARY KEY,
    payment_id UUID NOT NULL REFERENCES payment (id),
    status VARCHAR(32) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);
