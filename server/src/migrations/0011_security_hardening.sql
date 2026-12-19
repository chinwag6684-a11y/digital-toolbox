-- DigitalBox Migration 0011: remove demo payment/admin data and hash customer access tokens.
-- Apply once to databases that already use the pre-0011 schema.
-- Fresh databases use schema.sql (which already defines *_hash columns), then skip this migration.

-- Widen existing raw-token columns before replacing values with SHA-256 hex digests.
ALTER TABLE orders MODIFY COLUMN access_token CHAR(64) NOT NULL;
UPDATE orders SET access_token = LOWER(SHA2(access_token, 256));
ALTER TABLE orders CHANGE COLUMN access_token access_token_hash CHAR(64) NOT NULL;

ALTER TABLE ebook_orders MODIFY COLUMN access_token CHAR(64) NOT NULL;
UPDATE ebook_orders SET access_token = LOWER(SHA2(access_token, 256));
ALTER TABLE ebook_orders CHANGE COLUMN access_token access_token_hash CHAR(64) NOT NULL;

-- Remove the known development admin and disable only the known placeholder payment values.
DELETE FROM profiles WHERE email = 'admin@demo.local';

UPDATE payment_instructions
SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP
WHERE (method IN ('dana', 'ovo') AND account_detail = '0812-3456-7890')
   OR (method = 'qris' AND account_detail = 'Scan QR DigitalBox');
