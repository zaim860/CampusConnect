const pool = require('./db');
const { getWalletByMemberId } = require('./Wallet.model');

/**
 * Retrieve all expense categories.
 */
async function getExpenseCategories() {
  const query = 'SELECT * FROM expense_category ORDER BY expense_category_id ASC';
  const { rows } = await pool.query(query);
  return rows;
}

/**
 * Retrieve transactions / expenses for a specific member with optional filters.
 * Returns ALL transaction types (TOP_UP, WITHDRAWAL, PURCHASE, REFUND, EXPENSE).
 */
async function getExpensesByMemberId(memberId, options = {}) {
  const { type, categoryId, startDate, endDate, search, limit = 100, offset = 0 } = options;

  let query = `
    SELECT 
      t.trsc_id,
      t.wallet_id,
      t.expense_category_id,
      ec.expense_category_name,
      t.stripe_reference_id,
      t.trsc_type,
      t.trsc_amt,
      t.description,
      t.date_of_trsc,
      w.member_id
    FROM transaction t
    JOIN wallet w ON t.wallet_id = w.wallet_id
    LEFT JOIN expense_category ec ON t.expense_category_id = ec.expense_category_id
    WHERE w.member_id = $1
  `;

  const params = [memberId];
  let paramIndex = 2;

  // Filter by transaction type (e.g. TOP_UP, WITHDRAWAL, EXPENSE, etc.)
  if (type && type.toLowerCase() !== 'all') {
    const normType = type.toUpperCase().trim();
    if (normType === 'TOPUP' || normType === 'TOP_UP') {
      query += ` AND t.trsc_type = 'TOP_UP'`;
    } else if (normType === 'WITHDRAWAL') {
      query += ` AND t.trsc_type = 'WITHDRAWAL'`;
    } else if (normType === 'EXPENSE' || normType === 'PURCHASE') {
      query += ` AND t.trsc_type IN ('EXPENSE', 'PURCHASE')`;
    } else if (normType === 'REFUND') {
      query += ` AND t.trsc_type = 'REFUND'`;
    } else {
      query += ` AND t.trsc_type = $${paramIndex}`;
      params.push(normType);
      paramIndex++;
    }
  }

  if (categoryId) {
    query += ` AND t.expense_category_id = $${paramIndex}`;
    params.push(categoryId);
    paramIndex++;
  }

  if (startDate) {
    query += ` AND t.date_of_trsc >= $${paramIndex}`;
    params.push(startDate);
    paramIndex++;
  }

  if (endDate) {
    query += ` AND t.date_of_trsc <= $${paramIndex}`;
    params.push(endDate);
    paramIndex++;
  }

  if (search && search.trim()) {
    query += ` AND (t.description ILIKE $${paramIndex} OR t.stripe_reference_id ILIKE $${paramIndex})`;
    params.push(`%${search.trim()}%`);
    paramIndex++;
  }

  query += ` ORDER BY t.date_of_trsc DESC, t.trsc_id DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
  params.push(limit, offset);

  const { rows } = await pool.query(query, params);

  return rows.map((r) => {
    const isCredit = r.trsc_type === 'TOP_UP' || r.trsc_type === 'REFUND';
    return {
      trsc_id: r.trsc_id,
      wallet_id: r.wallet_id,
      trsc_type: r.trsc_type,
      normalized_type: r.trsc_type.toLowerCase().replace('_', ''),
      amount: parseFloat(r.trsc_amt),
      sign: isCredit ? '+' : '-',
      isCredit,
      description: r.description || `${r.trsc_type} Transaction`,
      category: r.expense_category_name || (isCredit ? 'Deposit' : 'General'),
      stripe_reference_id: r.stripe_reference_id,
      date_of_trsc: r.date_of_trsc,
    };
  });
}

/**
 * Get comprehensive financial summary for a member's transaction history.
 */
async function getExpenseSummaryByMemberId(memberId) {
  // 1. Get current wallet balance
  const wallet = await getWalletByMemberId(memberId);
  const currentBalance = parseFloat(wallet ? wallet.wallet_balance : 0);

  // 2. Aggregations by type
  const query = `
    SELECT 
      t.trsc_type,
      COUNT(t.trsc_id) AS count,
      COALESCE(SUM(t.trsc_amt), 0) AS total_amount
    FROM transaction t
    JOIN wallet w ON t.wallet_id = w.wallet_id
    WHERE w.member_id = $1
    GROUP BY t.trsc_type
  `;
  const { rows } = await pool.query(query, [memberId]);

  let totalToppedUp = 0;
  let totalWithdrawn = 0;
  let totalExpenses = 0;
  let totalCount = 0;

  rows.forEach((r) => {
    const amt = parseFloat(r.total_amount) || 0;
    const cnt = parseInt(r.count, 10) || 0;
    totalCount += cnt;

    if (r.trsc_type === 'TOP_UP') {
      totalToppedUp += amt;
    } else if (r.trsc_type === 'WITHDRAWAL') {
      totalWithdrawn += amt;
    } else if (r.trsc_type === 'EXPENSE' || r.trsc_type === 'PURCHASE') {
      totalExpenses += amt;
    }
  });

  // 3. Past 7 days activity
  const weekQuery = `
    SELECT 
      COALESCE(SUM(CASE WHEN t.trsc_type = 'TOP_UP' THEN t.trsc_amt ELSE 0 END), 0) AS week_added,
      COALESCE(SUM(CASE WHEN t.trsc_type != 'TOP_UP' THEN t.trsc_amt ELSE 0 END), 0) AS week_spent
    FROM transaction t
    JOIN wallet w ON t.wallet_id = w.wallet_id
    WHERE w.member_id = $1 AND t.date_of_trsc >= NOW() - INTERVAL '7 days'
  `;
  const weekRes = await pool.query(weekQuery, [memberId]);

  return {
    walletBalance: currentBalance,
    totalToppedUp,
    totalWithdrawn,
    totalExpenses,
    totalOutflow: totalWithdrawn + totalExpenses,
    totalCount,
    weekAdded: parseFloat(weekRes.rows[0].week_added) || 0,
    weekSpent: parseFloat(weekRes.rows[0].week_spent) || 0,
    breakdownByType: rows.map((r) => ({
      type: r.trsc_type,
      count: parseInt(r.count, 10),
      totalAmount: parseFloat(r.total_amount) || 0,
    })),
  };
}

/**
 * Delete a transaction record by its transaction ID.
 */
async function deleteExpense(trscId, memberId) {
  const checkQuery = `
    SELECT t.trsc_id, t.wallet_id, t.trsc_amt 
    FROM transaction t
    JOIN wallet w ON t.wallet_id = w.wallet_id
    WHERE t.trsc_id = $1 AND w.member_id = $2
  `;
  const { rows } = await pool.query(checkQuery, [trscId, memberId]);
  if (rows.length === 0) {
    throw new Error('Transaction record not found or does not belong to you');
  }

  const deleteQuery = 'DELETE FROM transaction WHERE trsc_id = $1 RETURNING *';
  const deleteRes = await pool.query(deleteQuery, [trscId]);
  return deleteRes.rows[0];
}

/**
 * Retrieve all transactions (top-ups, withdrawals, expenses, purchases) for a member.
 * Formatted specifically for budget.js: [{ type: 'topup'|'withdrawal'|'expense', amount, description, created_at }]
 */
async function getMemberTransactions(memberId) {
  const query = `
    SELECT 
      t.trsc_id,
      t.wallet_id,
      t.trsc_type,
      t.trsc_amt,
      t.description,
      t.date_of_trsc,
      ec.expense_category_name
    FROM transaction t
    JOIN wallet w ON t.wallet_id = w.wallet_id
    LEFT JOIN expense_category ec ON t.expense_category_id = ec.expense_category_id
    WHERE w.member_id = $1
    ORDER BY t.date_of_trsc DESC, t.trsc_id DESC
  `;
  const { rows } = await pool.query(query, [memberId]);

  return rows.map((r) => {
    let normalizedType = 'expense';
    if (r.trsc_type === 'TOP_UP') normalizedType = 'topup';
    else if (r.trsc_type === 'WITHDRAWAL') normalizedType = 'withdrawal';
    else if (r.trsc_type === 'REFUND') normalizedType = 'topup'; // credits wallet
    else normalizedType = 'expense';

    return {
      id: r.trsc_id,
      type: normalizedType,
      rawType: r.trsc_type,
      amount: parseFloat(r.trsc_amt),
      description: r.description || (r.trsc_type === 'TOP_UP' ? 'Wallet Top-Up' : 'Expense'),
      category: r.expense_category_name || (r.trsc_type === 'TOP_UP' ? 'Deposit' : 'General'),
      created_at: r.date_of_trsc,
    };
  });
}

module.exports = {
  getExpenseCategories,
  getExpensesByMemberId,
  getExpenseSummaryByMemberId,
  deleteExpense,
  getMemberTransactions,
};
