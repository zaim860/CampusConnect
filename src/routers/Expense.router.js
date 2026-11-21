const express = require('express');
const router = express.Router();
const {
  getExpenseCategories,
  getExpensesByMemberId,
  getExpenseSummaryByMemberId,
  deleteExpense,
} = require('../models/Expense.model');

/**
 * Helper to resolve the authenticated or requested member ID.
 */
function resolveMemberId(req) {
  if (req.session && req.session.memberId) return Number(req.session.memberId);
  if (req.session && req.session.member_id) return Number(req.session.member_id);
  if (req.user && req.user.member_id) return Number(req.user.member_id);
  if (req.query && req.query.memberId) return Number(req.query.memberId);
  if (req.body && req.body.memberId) return Number(req.body.memberId);
  return null;
}

/**
 * GET /api/expenses/categories
 * Returns all available expense categories.
 */
router.get('/categories', async (req, res, next) => {
  try {
    const categories = await getExpenseCategories();
    res.status(200).json({ categories });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/expenses/summary
 * Returns overall financial summary (wallet balance, total top-ups, total withdrawals, total count).
 */
router.get('/summary', async (req, res, next) => {
  try {
    const memberId = resolveMemberId(req);
    if (!memberId) {
      return res.status(401).json({ error: 'Please log in.' });
    }
    const summary = await getExpenseSummaryByMemberId(memberId);
    res.status(200).json(summary);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/expenses
 * Returns list of transaction history records (Top-ups, Withdrawals, Expenses, Purchases, Refunds) for the member.
 */
router.get('/', async (req, res, next) => {
  try {
    const memberId = resolveMemberId(req);
    if (!memberId) {
      return res.status(401).json({ error: 'Please log in.' });
    }
    const { type, categoryId, startDate, endDate, search, limit, offset } = req.query;

    const options = {
      type: type || undefined,
      categoryId: categoryId ? Number(categoryId) : undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      search: search || undefined,
      limit: limit ? Number(limit) : 100,
      offset: offset ? Number(offset) : 0,
    };

    const expenses = await getExpensesByMemberId(memberId, options);
    res.status(200).json({
      memberId,
      expenses,
      count: expenses.length,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/expenses/:id
 * Deletes a transaction record.
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const trscId = Number(req.params.id);
    if (isNaN(trscId)) {
      return res.status(400).json({ error: 'Invalid expense ID' });
    }

    const memberId = resolveMemberId(req);
    if (!memberId) {
      return res.status(401).json({ error: 'Please log in.' });
    }
    const deleted = await deleteExpense(trscId, memberId);

    res.status(200).json({
      success: true,
      message: 'Transaction record deleted successfully',
      deleted,
    });
  } catch (err) {
    if (err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    next(err);
  }
});

module.exports = router;
