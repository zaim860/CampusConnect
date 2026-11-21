const db = require('./db');

async function getMemberPasscode(memberId) {
  const { rows } = await db.query(
    'SELECT payment_passcode_hash FROM member WHERE member_id = $1 AND is_active = TRUE',
    [memberId],
  );
  return rows[0];
}

async function getBudgetData(memberId, passcodeHash) {
  const { rows } = await db.query(
    `SELECT COALESCE(w.wallet_balance, 0) AS balance,
            COALESCE((
              SELECT json_agg(
                json_build_object(
                  'type', CASE t.trsc_type
                    WHEN 'TOP_UP' THEN 'topup'
                    WHEN 'PURCHASE' THEN 'expense'
                    ELSE LOWER(t.trsc_type)
                  END,
                  'amount', ABS(t.trsc_amt),
                  'description', t.description,
                  'created_at', t.date_of_trsc
                ) ORDER BY t.date_of_trsc DESC NULLS LAST, t.trsc_id DESC
              )
              FROM transaction t
              WHERE t.wallet_id = w.wallet_id
            ), '[]'::json) AS transactions
     FROM member m
     LEFT JOIN wallet w ON w.member_id = m.member_id
     WHERE m.member_id = $1 AND m.is_active = TRUE
       AND m.payment_passcode_hash IS NOT DISTINCT FROM $2`,
    [memberId, passcodeHash],
  );
  return rows[0];
}

module.exports = { getMemberPasscode, getBudgetData };
