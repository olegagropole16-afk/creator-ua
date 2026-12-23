-- Keep the cached credit balance synchronized with the immutable ledger.
-- Every ledger amount is a signed delta: charges/reservations are negative,
-- grants/purchases/refunds are positive. A failed debit aborts atomically.

CREATE TRIGGER IF NOT EXISTS credit_ledger_apply_insert
AFTER INSERT ON credit_ledger
BEGIN
  SELECT CASE
    WHEN NOT EXISTS (
      SELECT 1 FROM credit_accounts WHERE user_id = NEW.user_id
    )
    THEN RAISE(ABORT, 'credit account missing')
  END;

  UPDATE credit_accounts
  SET balance = balance + NEW.amount,
      updated_at = datetime('now')
  WHERE user_id = NEW.user_id;

  SELECT CASE
    WHEN (SELECT balance FROM credit_accounts WHERE user_id = NEW.user_id) < 0
    THEN RAISE(ABORT, 'insufficient credits')
  END;
END;

-- Ledger entries are the financial audit trail and must never be rewritten.
CREATE TRIGGER IF NOT EXISTS credit_ledger_prevent_update
BEFORE UPDATE ON credit_ledger
BEGIN
  SELECT RAISE(ABORT, 'credit ledger entries are immutable');
END;

CREATE TRIGGER IF NOT EXISTS credit_ledger_prevent_delete
BEFORE DELETE ON credit_ledger
BEGIN
  SELECT RAISE(ABORT, 'credit ledger entries are immutable');
END;
