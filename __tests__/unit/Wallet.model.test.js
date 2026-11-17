const pool = require('../../src/models/db');
const {
  getWalletByMemberId,
  getWalletById,
  getLatestStripePayment,
  topUpWallet,
  withdrawFromWallet,
} = require('../../src/models/Wallet.model');

// Mock db module
jest.mock('../../src/models/db', () => ({
  query: jest.fn(),
  connect: jest.fn(),
  end: jest.fn(),
}));

afterAll(() => {
  jest.restoreAllMocks();
});

describe('Wallet.model - Unit Tests', () => {
  let mockClient;

  beforeEach(() => {
    jest.clearAllMocks();
    mockClient = {
      query: jest.fn(),
      release: jest.fn(),
    };
    pool.connect.mockResolvedValue(mockClient);
  });

  describe('getWalletByMemberId', () => {
    test('should return existing wallet if found', async () => {
      const mockWallet = { wallet_id: 1, member_id: 10, wallet_balance: '50.00' };
      pool.query.mockResolvedValueOnce({ rows: [mockWallet] });

      const result = await getWalletByMemberId(10);
      expect(result).toEqual(mockWallet);
      expect(pool.query).toHaveBeenCalledWith(
        'SELECT * FROM wallet WHERE member_id = $1',
        [10]
      );
    });

    test('should insert and return new wallet if none exists', async () => {
      const createdWallet = { wallet_id: 2, member_id: 20, wallet_balance: '0.00' };
      pool.query
        .mockResolvedValueOnce({ rows: [] }) // select wallet none
        .mockResolvedValueOnce({ rows: [{ member_id: 20 }] }) // member exists check
        .mockResolvedValueOnce({ rows: [createdWallet] }); // insert wallet returning

      const result = await getWalletByMemberId(20);
      expect(result).toEqual(createdWallet);
    });
  });

  describe('getWalletById', () => {
    test('should return wallet by wallet_id', async () => {
      const mockWallet = { wallet_id: 5, member_id: 1, wallet_balance: '120.00' };
      pool.query.mockResolvedValueOnce({ rows: [mockWallet] });

      const result = await getWalletById(5);
      expect(result).toEqual(mockWallet);
    });

    test('should return null if wallet does not exist', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });

      const result = await getWalletById(999);
      expect(result).toBeNull();
    });
  });

  describe('getLatestStripePayment', () => {
    test('should return latest Stripe deposit transaction', async () => {
      const mockTrsc = { trsc_id: 1, wallet_id: 1, stripe_reference_id: 'cs_test_123', trsc_type: 'TOP_UP' };
      pool.query.mockResolvedValueOnce({ rows: [mockTrsc] });

      const result = await getLatestStripePayment(1);
      expect(result).toEqual(mockTrsc);
    });

    test('should return null when no previous Stripe payment exists', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });

      const result = await getLatestStripePayment(99);
      expect(result).toBeNull();
    });
  });

  describe('topUpWallet', () => {
    test('should reject non-positive amounts', async () => {
      await expect(
        topUpWallet({ walletId: 1, amount: 0 })
      ).rejects.toThrow('Top-up amount must be a positive number');

      await expect(
        topUpWallet({ walletId: 1, amount: -25 })
      ).rejects.toThrow('Top-up amount must be a positive number');
    });

    test('should atomically update wallet balance and insert record into transaction table', async () => {
      const updatedWallet = { wallet_id: 1, member_id: 1, wallet_balance: '150.00' };
      const createdTrsc = {
        trsc_id: 101,
        wallet_id: 1,
        trsc_type: 'TOP_UP',
        trsc_amt: '50.00',
        stripe_reference_id: 'cs_test_123',
      };

      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [updatedWallet] }) // UPDATE wallet
        .mockResolvedValueOnce({ rows: [] }) // Check existing stripe_reference_id
        .mockResolvedValueOnce({ rows: [createdTrsc] }) // INSERT INTO transaction
        .mockResolvedValueOnce({}); // COMMIT

      const result = await topUpWallet({
        walletId: 1,
        amount: 50.0,
        stripeReferenceId: 'cs_test_123',
      });

      expect(result.wallet).toEqual(updatedWallet);
      expect(result.transaction).toEqual(createdTrsc);
      expect(result.isDuplicate).toBe(false);
      expect(mockClient.release).toHaveBeenCalledTimes(1);
    });

    test('should rollback transaction on query failure', async () => {
      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockRejectedValueOnce(new Error('DB failure')); // Fail on UPDATE

      await expect(
        topUpWallet({ walletId: 1, amount: 20, stripeReferenceId: 'cs_err' })
      ).rejects.toThrow('DB failure');

      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
      expect(mockClient.release).toHaveBeenCalled();
    });
  });

  describe('withdrawFromWallet', () => {
    test('should reject non-positive amounts', async () => {
      await expect(
        withdrawFromWallet({ walletId: 1, amount: 0 })
      ).rejects.toThrow('Withdrawal amount must be a positive number');

      await expect(
        withdrawFromWallet({ walletId: 1, amount: -10 })
      ).rejects.toThrow('Withdrawal amount must be a positive number');
    });

    test('should reject withdrawal when balance is insufficient', async () => {
      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ wallet_balance: '15.00' }] }); // Available balance 15.00

      await expect(
        withdrawFromWallet({ walletId: 1, amount: 50.0 })
      ).rejects.toThrow('Insufficient wallet balance for withdrawal');

      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
      expect(mockClient.release).toHaveBeenCalled();
    });

    test('should successfully deduct wallet balance and record WITHDRAWAL transaction', async () => {
      const updatedWallet = { wallet_id: 1, wallet_balance: '30.00' };
      const createdTrsc = {
        trsc_id: 202,
        wallet_id: 1,
        trsc_type: 'WITHDRAWAL',
        trsc_amt: '20.00',
        stripe_reference_id: 're_test_999',
      };

      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({ rows: [{ wallet_balance: '50.00' }] }) // Balance check
        .mockResolvedValueOnce({ rows: [updatedWallet] }) // Deduct balance
        .mockResolvedValueOnce({ rows: [createdTrsc] }) // Insert WITHDRAWAL
        .mockResolvedValueOnce({}); // COMMIT

      const result = await withdrawFromWallet({
        walletId: 1,
        amount: 20.0,
        stripeRefundId: 're_test_999',
      });

      expect(result.wallet).toEqual(updatedWallet);
      expect(result.transaction).toEqual(createdTrsc);
      expect(mockClient.release).toHaveBeenCalledTimes(1);
    });
  });
});
