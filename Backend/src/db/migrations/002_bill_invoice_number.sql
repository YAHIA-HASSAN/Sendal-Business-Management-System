ALTER TABLE bill ADD COLUMN invoice_number INTEGER NOT NULL DEFAULT 0;

UPDATE bill AS current_bill
SET invoice_number = (
  SELECT COUNT(*)
  FROM bill AS earlier_bill
  WHERE earlier_bill.issue_datetime < current_bill.issue_datetime
     OR (
       earlier_bill.issue_datetime = current_bill.issue_datetime
       AND earlier_bill.id <= current_bill.id
     )
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_bill_invoice_number ON bill(invoice_number);

UPDATE cash_movement
SET reason = 'دفعة نقدية للفاتورة رقم ' || (
  SELECT invoice_number FROM bill WHERE bill.id = cash_movement.bill_id
)
WHERE type = 'in'
  AND bill_id IS NOT NULL
  AND reason LIKE 'دفعة نقدية للفاتورة %';

INSERT INTO app_metadata(key, value)
VALUES ('next_invoice_number', CAST((SELECT COALESCE(MAX(invoice_number), 0) + 1 FROM bill) AS TEXT))
ON CONFLICT(key) DO NOTHING;
