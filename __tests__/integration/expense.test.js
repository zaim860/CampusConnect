const request = require('supertest');
const app = require('../../src/app');

describe('Transactions & Expenses API Integration Tests', () => {
  describe('GET /api/expenses/categories', () => {
    test('should return 200 with categories list', async () => {
      const res = await request(app).get('/api/expenses/categories');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('categories');
      expect(Array.isArray(res.body.categories)).toBe(true);
    });
  });

  describe('GET /api/expenses/summary', () => {
    test('should return 200 with wallet balance and transaction summary', async () => {
      const res = await request(app).get('/api/expenses/summary?memberId=1');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('walletBalance');
      expect(res.body).toHaveProperty('totalToppedUp');
      expect(res.body).toHaveProperty('totalWithdrawn');
    });
  });

  describe('GET /api/expenses', () => {
    test('should return 200 with all transaction history records', async () => {
      const res = await request(app).get('/api/expenses?memberId=1');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('expenses');
      expect(Array.isArray(res.body.expenses)).toBe(true);
    });

    test('should filter by transaction type', async () => {
      const res = await request(app).get('/api/expenses?memberId=1&type=topup');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.expenses)).toBe(true);
    });
  });

  describe('DELETE /api/expenses/:id - Validation', () => {
    test('should reject non-numeric id with 400', async () => {
      const res = await request(app).delete('/api/expenses/abc');
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Invalid expense ID');
    });
  });

  describe('GET /wallet/:memberId/transactions - Validation', () => {
    test('should reject non-numeric memberId with 400', async () => {
      const res = await request(app).get('/wallet/notanumber/transactions');
      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Invalid member ID');
    });
  });
});
