const request = require('supertest');
const app = require('../../src/app');

describe('Wallet Integration Tests', () => {
  describe('GET /wallet/config', () => {
    test('should return 200 with config status and currency', async () => {
      const res = await request(app).get('/wallet/config');

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('isConfigured');
      expect(res.body).toHaveProperty('currency');
    });
  });

  describe('GET /wallet/:memberId - Validation', () => {
    test('should return 400 for non-numeric memberId', async () => {
      const res = await request(app).get('/wallet/abc');

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error', 'Invalid member ID');
    });
  });

  describe('POST /wallet/topup/create-session - Price Range Validation', () => {
    test('should reject amount below minimum $1.00', async () => {
      const res = await request(app)
        .post('/wallet/topup/create-session')
        .send({ amount: 0.5, memberId: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('at least $1.00');
    });

    test('should reject negative amount', async () => {
      const res = await request(app)
        .post('/wallet/topup/create-session')
        .send({ amount: -10, memberId: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('at least $1.00');
    });

    test('should reject amount exceeding maximum $1,000.00', async () => {
      const res = await request(app)
        .post('/wallet/topup/create-session')
        .send({ amount: 1500, memberId: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('cannot exceed $1,000.00');
    });

    test('should reject non-numeric amount string', async () => {
      const res = await request(app)
        .post('/wallet/topup/create-session')
        .send({ amount: 'invalid-amount', memberId: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('at least $1.00');
    });
  });

  describe('GET /wallet/topup/verify - Session Parameter Validation', () => {
    test('should return 400 when session_id query is missing', async () => {
      const res = await request(app).get('/wallet/topup/verify');

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Missing session_id');
    });
  });

  describe('POST /wallet/withdraw - Price & Boundary Validation', () => {
    test('should reject withdrawal amount below minimum $1.00', async () => {
      const res = await request(app)
        .post('/wallet/withdraw')
        .send({ amount: 0.5, memberId: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('at least $1.00');
    });

    test('should reject negative withdrawal amount', async () => {
      const res = await request(app)
        .post('/wallet/withdraw')
        .send({ amount: -20, memberId: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('at least $1.00');
    });

    test('should reject non-numeric withdrawal amount', async () => {
      const res = await request(app)
        .post('/wallet/withdraw')
        .send({ amount: 'invalid', memberId: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('at least $1.00');
    });
  });

  describe('Budget Goal API Integration Tests', () => {
    describe('GET /wallet/budget-goal', () => {
      test('should return 200 with budget goal and spending calculation', async () => {
        const res = await request(app).get('/wallet/budget-goal?memberId=1');
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('weeklyBudget');
        expect(res.body).toHaveProperty('spentThisWeek');
        expect(res.body).toHaveProperty('remaining');
        expect(res.body).toHaveProperty('percentage');
        expect(res.body).toHaveProperty('status');
      });

      test('should reject unauthenticated request with 401', async () => {
        const res = await request(app)
          .get('/wallet/budget-goal')
          .set('x-test-unauthenticated', 'true');
        expect(res.status).toBe(401);
      });
    });

    describe('PUT /wallet/budget-goal', () => {
      test('should reject non-positive or sub-$1 budget', async () => {
        const res = await request(app)
          .put('/wallet/budget-goal')
          .send({ weeklyBudget: 0.5, memberId: 1 });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('at least $1.00');
      });

      test('should reject amount exceeding $5,000.00', async () => {
        const res = await request(app)
          .put('/wallet/budget-goal')
          .send({ weeklyBudget: 99999, memberId: 1 });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('cannot exceed $5,000.00');
      });

      test('should update weekly budget successfully', async () => {
        const res = await request(app)
          .put('/wallet/budget-goal')
          .send({ weeklyBudget: 150, memberId: 1 });
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.summary.weeklyBudget).toBe(150);
      });
    });
  });
});
