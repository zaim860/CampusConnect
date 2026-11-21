const pool = require('../../src/models/db');
const {
  getExpenseCategories,
  getExpensesByMemberId,
  getExpenseSummaryByMemberId,
  deleteExpense,
  getMemberTransactions,
} = require('../../src/models/Expense.model');

jest.mock('../../src/models/db', () => ({
  query: jest.fn(),
  connect: jest.fn(),
  end: jest.fn(),
}));

jest.mock('../../src/models/Wallet.model', () => ({
  getWalletByMemberId: jest.fn().mockResolvedValue({ wallet_id: 10, member_id: 1, wallet_balance: '150.00' }),
}));

afterAll(() => {
  jest.restoreAllMocks();
});

describe('Expense.model - Transaction History Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getExpenseCategories', () => {
    test('should return list of categories', async () => {
      const mockCats = [
        { expense_category_id: 1, expense_category_name: 'Food & Dining' },
        { expense_category_id: 2, expense_category_name: 'Transport' },
      ];
      pool.query.mockResolvedValueOnce({ rows: mockCats });

      const res = await getExpenseCategories();
      expect(res).toEqual(mockCats);
      expect(pool.query).toHaveBeenCalledWith(
        'SELECT * FROM expense_category ORDER BY expense_category_id ASC'
      );
    });
  });

  describe('getExpensesByMemberId', () => {
    test('should return all transactions including top-ups and withdrawals', async () => {
      const rawRows = [
        {
          trsc_id: 16,
          wallet_id: 10,
          trsc_type: 'TOP_UP',
          trsc_amt: '50.00',
          description: 'Stripe Wallet Deposit ($50.00 SGD)',
          date_of_trsc: '2026-11-21T05:11:23.449Z',
          stripe_reference_id: 'cs_test_123',
        },
        {
          trsc_id: 15,
          wallet_id: 10,
          trsc_type: 'WITHDRAWAL',
          trsc_amt: '25.00',
          description: 'Stripe Card Refund',
          date_of_trsc: '2026-11-17T07:56:01.653Z',
          stripe_reference_id: 're_test_456',
        },
      ];
      pool.query.mockResolvedValueOnce({ rows: rawRows });

      const res = await getExpensesByMemberId(1, { type: 'all' });
      expect(res.length).toBe(2);

      // Verify top-up properties
      expect(res[0].trsc_id).toBe(16);
      expect(res[0].trsc_type).toBe('TOP_UP');
      expect(res[0].amount).toBe(50.0);
      expect(res[0].sign).toBe('+');
      expect(res[0].isCredit).toBe(true);

      // Verify withdrawal properties
      expect(res[1].trsc_id).toBe(15);
      expect(res[1].trsc_type).toBe('WITHDRAWAL');
      expect(res[1].amount).toBe(25.0);
      expect(res[1].sign).toBe('-');
      expect(res[1].isCredit).toBe(false);
    });

    test('should filter by specific transaction type', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });

      await getExpensesByMemberId(1, { type: 'topup', search: 'Deposit' });
      expect(pool.query).toHaveBeenCalled();
      const callArgs = pool.query.mock.calls[0];
      expect(callArgs[0]).toContain("t.trsc_type = 'TOP_UP'");
      expect(callArgs[0]).toContain('ILIKE');
    });
  });

  describe('getExpenseSummaryByMemberId', () => {
    test('should calculate walletBalance, totalToppedUp, totalWithdrawn, and totalCount', async () => {
      pool.query
        .mockResolvedValueOnce({
          rows: [
            { trsc_type: 'TOP_UP', count: '4', total_amount: '200.00' },
            { trsc_type: 'WITHDRAWAL', count: '2', total_amount: '50.00' },
            { trsc_type: 'EXPENSE', count: '1', total_amount: '15.00' },
          ],
        })
        .mockResolvedValueOnce({
          rows: [{ week_added: '50.00', week_spent: '15.00' }],
        });

      const summary = await getExpenseSummaryByMemberId(1);
      expect(summary.walletBalance).toBe(150.0);
      expect(summary.totalToppedUp).toBe(200.0);
      expect(summary.totalWithdrawn).toBe(50.0);
      expect(summary.totalExpenses).toBe(15.0);
      expect(summary.totalOutflow).toBe(65.0);
      expect(summary.totalCount).toBe(7);
      expect(summary.weekAdded).toBe(50.0);
      expect(summary.weekSpent).toBe(15.0);
    });
  });

  describe('deleteExpense', () => {
    test('should throw error if transaction not found', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });

      await expect(deleteExpense(999, 1)).rejects.toThrow(
        'Transaction record not found or does not belong to you'
      );
    });

    test('should delete transaction if owned by member', async () => {
      const deletedRecord = { trsc_id: 16, trsc_amt: '50.00' };
      pool.query
        .mockResolvedValueOnce({ rows: [deletedRecord] })
        .mockResolvedValueOnce({ rows: [deletedRecord] });

      const res = await deleteExpense(16, 1);
      expect(res).toEqual(deletedRecord);
    });
  });

  describe('getMemberTransactions', () => {
    test('should normalize transaction types for budget page', async () => {
      const rawRows = [
        { trsc_id: 1, trsc_type: 'TOP_UP', trsc_amt: '50.00', description: 'Stripe Deposit', date_of_trsc: '2026-11-21' },
        { trsc_id: 2, trsc_type: 'WITHDRAWAL', trsc_amt: '20.00', description: 'Card Refund', date_of_trsc: '2026-11-20' },
      ];
      pool.query.mockResolvedValueOnce({ rows: rawRows });

      const txs = await getMemberTransactions(1);
      expect(txs.length).toBe(2);
      expect(txs[0].type).toBe('topup');
      expect(txs[1].type).toBe('withdrawal');
    });
  });
});
