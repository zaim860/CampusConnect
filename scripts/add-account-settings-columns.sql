ALTER TABLE member
    ADD COLUMN IF NOT EXISTS phone_number VARCHAR(16),
    ADD COLUMN IF NOT EXISTS payment_passcode_hash VARCHAR(255);
