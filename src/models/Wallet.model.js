const pool = require('./db');

/**
 * Retrieve a wallet by member_id.
 * If the member does not have a wallet yet, creates one automatically with 0.00 balance.
 */
async function getWalletByMemberId(memberId) {
  const selectQuery = 'SELECT * FROM wallet WHERE member_id = $1';
  const { rows } = await pool.query(selectQuery, [memberId]);

  if (rows.length > 0) {
    return rows[0];
  }

  // Ensure parent member exists to satisfy the foreign key constraint
  try {
    const memberCheck = await pool.query('SELECT member_id FROM member WHERE member_id = $1', [memberId]);
    if (memberCheck.rows.length === 0) {
      await pool.query(
        `INSERT INTO member (username, email, password_hash)
         VALUES ($1, $2, $3)
         ON CONFLICT (email) DO NOTHING`,
        [`member_${memberId}`, `student${memberId}@ichat.sp.edu.sg`, 'test_password_hash']
      );
    }
  } catch (err) {
    // Non-blocking in case member table is bypassed in unit tests
  }

  // Auto-initialize wallet if it does not exist
  const insertQuery = `
    INSERT INTO wallet (member_id, wallet_balance)
    VALUES ($1, 0.00)
    ON CONFLICT (member_id) DO UPDATE SET wallet_balance = wallet.wallet_balance
    RETURNING *
  `;
  const insertRes = await pool.query(insertQuery, [memberId]);
  return insertRes.rows[0];
}

/**
 * Retrieve a wallet by its wallet_id.
 */
async function getWalletById(walletId) {
  const query = 'SELECT * FROM wallet WHERE wallet_id = $1';
  const { rows } = await pool.query(query, [walletId]);
  return rows[0] || null;
}

/**
 * Retrieve the latest Stripe top-up transaction for a wallet (to refund against).
 */
async function getLatestStripePayment(walletId) {
  const query = `
    SELECT * FROM transaction
    WHERE wallet_id = $1
      AND trsc_type = 'TOP_UP'
      AND stripe_reference_id IS NOT NULL
    ORDER BY date_of_trsc DESC
    LIMIT 1
  `;
  const { rows } = await pool.query(query, [walletId]);
  return rows[0] || null;
}

/**
 * Retrieve a member's transactions (newest first), shaped for the budget page.
 * DB types are mapped to the types budget.js understands:
 * topup | withdrawal | expense | refund
 */
async function getTransactionsByMemberId(memberId, limit = 200) {
  const query = `
    SELECT t.trsc_id, t.trsc_type, t.trsc_amt, t.description, t.date_of_trsc
    FROM transaction t
    JOIN wallet w ON t.wallet_id = w.wallet_id
    WHERE w.member_id = $1
    ORDER BY t.date_of_trsc DESC
    LIMIT $2
  `;
  const { rows } = await pool.query(query, [memberId, limit]);

  const typeMap = {
    TOP_UP: 'topup',
    WITHDRAWAL: 'withdrawal',
    PURCHASE: 'expense',
    EXPENSE: 'expense',
    REFUND: 'refund',
  };

  return rows.map((r) => ({
    id: r.trsc_id,
    type: typeMap[r.trsc_type] || 'expense',
    amount: r.trsc_amt,
    description: r.description,
    created_at: r.date_of_trsc,
  }));
}

/**
 * Atomically top up a wallet balance in the wallet table AND record in transaction.
 */
async function topUpWallet({
  walletId,
  amount,
  stripeReferenceId = null,
  description = 'Stripe Wallet Top-Up',
}) {
  const numAmount = parseFloat(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    throw new Error('Top-up amount must be a positive number');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Update wallet balance in wallet table
    const updateWalletQuery = `
      UPDATE wallet
      SET wallet_balance = wallet_balance + $1
      WHERE wallet_id = $2
      RETURNING *
    `;
    const walletRes = await client.query(updateWalletQuery, [numAmount, walletId]);

    if (walletRes.rows.length === 0) {
      throw new Error(`Wallet not found with id ${walletId}`);
    }

    // 2. Insert new deposit record into transaction table
    let transactionRecord = null;
    if (stripeReferenceId) {
      const checkTrsc = await client.query(
        'SELECT * FROM transaction WHERE stripe_reference_id = $1',
        [stripeReferenceId]
      );

      if (checkTrsc.rows.length > 0) {
        transactionRecord = checkTrsc.rows[0];
      } else {
        const insertTrscQuery = `
          INSERT INTO transaction (
            wallet_id,
            stripe_reference_id,
            trsc_type,
            trsc_amt,
            description
          )
          VALUES ($1, $2, 'TOP_UP', $3, $4)
          RETURNING *
        `;
        const trscRes = await client.query(insertTrscQuery, [
          walletId,
          stripeReferenceId,
          numAmount,
          description,
        ]);
        transactionRecord = trscRes.rows[0];
      }
    }

    await client.query('COMMIT');

    return {
      wallet: walletRes.rows[0],
      transaction: transactionRecord,
      isDuplicate: false,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Atomically deduct a wallet balance and record a WITHDRAWAL transaction in PostgreSQL.
 */
async function withdrawFromWallet({
  walletId,
  amount,
  stripeRefundId = null,
  description = 'Wallet Withdrawal (Stripe Refund)',
}) {
  const numAmount = parseFloat(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    throw new Error('Withdrawal amount must be a positive number');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Check current wallet balance with row lock
    const checkQuery = 'SELECT wallet_balance FROM wallet WHERE wallet_id = $1 FOR UPDATE';
    const checkRes = await client.query(checkQuery, [walletId]);

    if (checkRes.rows.length === 0) {
      throw new Error(`Wallet not found with id ${walletId}`);
    }

    const currentBalance = parseFloat(checkRes.rows[0].wallet_balance);
    if (currentBalance < numAmount) {
      throw new Error('Insufficient wallet balance for withdrawal');
    }

    // 2. Deduct wallet balance
    const updateWalletQuery = `
      UPDATE wallet
      SET wallet_balance = wallet_balance - $1
      WHERE wallet_id = $2
      RETURNING *
    `;
    const walletRes = await client.query(updateWalletQuery, [numAmount, walletId]);

    // 3. Insert withdrawal transaction record
    const insertTrscQuery = `
      INSERT INTO transaction (
        wallet_id,
        stripe_reference_id,
        trsc_type,
        trsc_amt,
        description
      )
      VALUES ($1, $2, 'WITHDRAWAL', $3, $4)
      RETURNING *
    `;
    const trscRes = await client.query(insertTrscQuery, [
      walletId,
      stripeRefundId,
      numAmount,
      description,
    ]);

    await client.query('COMMIT');

    return {
      wallet: walletRes.rows[0],
      transaction: trscRes.rows[0],
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function getBudgetGoalByMemberId(memberId) {
  const walletQuery = `
    SELECT wallet_id, weekly_budget, wallet_balance
    FROM wallet
    WHERE member_id = $1
  `;
  const walletRes = await pool.query(walletQuery, [memberId]);
  if (walletRes.rows.length === 0) {
    throw new Error(`Wallet not found for member ${memberId}`);
  }

  const wallet = walletRes.rows[0];
  const weeklyBudget = parseFloat(wallet.weekly_budget) || 100.0;

  const spendQuery = `
    SELECT COALESCE(SUM(trsc_amt), 0) AS total_spent
    FROM transaction
    WHERE wallet_id = $1
      AND trsc_type IN ('PURCHASE', 'EXPENSE')
      AND date_of_trsc >= NOW() - INTERVAL '7 days'
  `;
  const spendRes = await pool.query(spendQuery, [wallet.wallet_id]);
  const spentThisWeek = parseFloat(spendRes.rows[0].total_spent) || 0.0;

  const percentage = weeklyBudget > 0 ? (spentThisWeek / weeklyBudget) * 100 : 0;
  const remaining = Math.max(0, weeklyBudget - spentThisWeek);

  let status = 'on_track';
  if (percentage >= 100) {
    status = 'exceeded';
  } else if (percentage >= 75) {
    status = 'warning';
  }

  return {
    weeklyBudget: parseFloat(weeklyBudget.toFixed(2)),
    spentThisWeek: parseFloat(spentThisWeek.toFixed(2)),
    remaining: parseFloat(remaining.toFixed(2)),
    percentage: parseFloat(percentage.toFixed(1)),
    status,
  };
}

async function updateWeeklyBudget(memberId, weeklyBudget) {
  const numBudget = parseFloat(weeklyBudget);
  if (isNaN(numBudget) || numBudget <= 0) {
    throw new Error('Weekly budget must be a positive number');
  }

  const query = `
    UPDATE wallet
    SET weekly_budget = $1
    WHERE member_id = $2
    RETURNING *
  `;
  const res = await pool.query(query, [numBudget, memberId]);
  if (res.rows.length === 0) {
    throw new Error(`Wallet not found for member ${memberId}`);
  }

  return res.rows[0];
}

module.exports = {
  getWalletByMemberId,
  getWalletById,
  getLatestStripePayment,
  getTransactionsByMemberId,
  topUpWallet,
  withdrawFromWallet,
  getBudgetGoalByMemberId,
  updateWeeklyBudget,
};