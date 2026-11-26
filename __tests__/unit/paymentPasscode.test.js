const bcrypt = require('bcryptjs');
const request = require('supertest');
const Cart = require('../../src/models/cart.model');
const Member = require('../../src/models/Member.model');
const Wallet = require('../../src/models/Wallet.model');
const securityCode = require('../../src/models/securityCode.model');

jest.mock('../../src/models/cart.model');
jest.mock('../../src/models/Member.model');
jest.mock('../../src/models/Wallet.model');
jest.mock('../../src/models/securityCode.model');

const mockCreateStripeSession = jest.fn();
const mockCreateStripeRefund = jest.fn();
jest.mock('stripe', () => () => ({
  checkout: { sessions: { create: mockCreateStripeSession } },
  refunds: { create: mockCreateStripeRefund },
}));

process.env.STRIPE_SECRET_KEY = 'sk_test_mock';
const app = require('../../src/app');

const memberId = 19;
const password = 'example-password';
const passcode = '012345';
const passcodeHash = bcrypt.hashSync(passcode, 4);
const order = { cartItemIds: [7], voucherCode: 'NONE', pickupTime: 'ASAP' };
const topUp = { amount: 25 };
const withdrawal = { amount: 10, description: 'Test withdrawal' };

async function login() {
  const client = request.agent(app);
  await client.post('/auth/login').send({ email: 'member@example.test', password }).expect(200);
  return client;
}

beforeEach(() => {
  jest.clearAllMocks();
  Member.findActiveMemberByEmail.mockResolvedValue({
    member_id: memberId,
    username: 'member',
    email: 'member@example.test',
    password_hash: bcrypt.hashSync(password, 4),
  });
  securityCode.getMemberPasscode.mockResolvedValue({ payment_passcode_hash: passcodeHash });
  Cart.processCheckout.mockResolvedValue({ orderId: 2, finalTotal: 8 });
  Wallet.getWalletByMemberId.mockResolvedValue({ wallet_id: 5, wallet_balance: '30.00' });
  Wallet.getLatestStripePayment.mockResolvedValue({ stripe_reference_id: 'pi_test_mock' });
  Wallet.withdrawFromWallet.mockResolvedValue({ wallet: { wallet_balance: '20.00' } });
  mockCreateStripeSession.mockResolvedValue({
    url: 'https://checkout.example.test/session',
    id: 'cs_test_mock',
  });
  mockCreateStripeRefund.mockResolvedValue({ id: 're_test_mock', status: 'succeeded' });
});

test('checkout verifies the passcode before placing an order', async () => {
  const client = await login();
  const missing = await client.post('/api/cart/checkout').send(order).expect(403);
  expect(missing.body.code).toBe('PASSCODE_REQUIRED');
  await client
    .post('/api/cart/checkout')
    .send({ ...order, passcode: '111111' })
    .expect(403);
  expect(Cart.processCheckout).not.toHaveBeenCalled();

  const success = await client
    .post('/api/cart/checkout')
    .send({ ...order, passcode })
    .expect(200);
  expect(success.body.orderId).toBe(2);
  expect(Cart.processCheckout).toHaveBeenCalledTimes(1);
  expect(Cart.processCheckout).toHaveBeenCalledWith(memberId, [7], 'NONE', 'ASAP');
});

test('top-up verification grants access only in the current session and only for top-ups', async () => {
  const client = await login();
  const newSession = await login();
  const access = await client.post('/wallet/topup/access').send({}).expect(403);
  expect(access.body.code).toBe('PASSCODE_REQUIRED');
  await client.post('/wallet/topup/create-session').send(topUp).expect(403);
  await client.post('/wallet/topup/access').send({ passcode: '111111' }).expect(403);
  await client.post('/wallet/topup/create-session').send(topUp).expect(403);
  expect(mockCreateStripeSession).not.toHaveBeenCalled();

  await client.post('/wallet/topup/access').send({ passcode }).expect(200, { verified: true });
  await newSession.post('/wallet/topup/create-session').send(topUp).expect(403);
  await client.post('/api/cart/checkout').send(order).expect(403);
  await client.post('/wallet/topup/create-session').send(topUp).expect(200);
  expect(mockCreateStripeSession).toHaveBeenCalledTimes(1);
});

test('an expired top-up approval requires verification again', async () => {
  const client = await login();
  await client.post('/wallet/topup/access').send({ passcode }).expect(200);

  const clock = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 11 * 60 * 1000);
  try {
    const expired = await client.post('/wallet/topup/create-session').send(topUp).expect(403);
    expect(expired.body.code).toBe('PASSCODE_REQUIRED');
    expect(mockCreateStripeSession).not.toHaveBeenCalled();
    await client
      .post('/wallet/topup/create-session')
      .send({ ...topUp, passcode })
      .expect(200);
  } finally {
    clock.mockRestore();
  }
});

test('top-up can proceed after the member removes their passcode', async () => {
  const client = await login();
  await client.post('/wallet/topup/access').send({}).expect(403);
  securityCode.getMemberPasscode.mockResolvedValue({ payment_passcode_hash: null });

  await client.post('/wallet/topup/access').send({}).expect(200, { verified: false });
  await client.post('/wallet/topup/create-session').send(topUp).expect(200);
  expect(mockCreateStripeSession).toHaveBeenCalledTimes(1);
});

test('withdrawal approval is specific to the action and signed-in session', async () => {
  const client = await login();
  const newSession = await login();
  await client.post('/wallet/topup/access').send({ passcode }).expect(200);

  const missing = await client.post('/wallet/withdraw').send(withdrawal).expect(403);
  expect(missing.body.code).toBe('PASSCODE_REQUIRED');
  await client.post('/wallet/withdraw/access').send({ passcode: '111111' }).expect(403);
  await client.post('/wallet/withdraw').send(withdrawal).expect(403);
  expect(mockCreateStripeRefund).not.toHaveBeenCalled();

  await client.post('/wallet/withdraw/access').send({ passcode }).expect(200, { verified: true });
  await newSession.post('/wallet/withdraw').send(withdrawal).expect(403);
  await client.post('/wallet/withdraw').send(withdrawal).expect(200);
  expect(mockCreateStripeRefund).toHaveBeenCalledTimes(1);
});

test('withdrawal can verify the passcode at submission when access has not been granted', async () => {
  const client = await login();
  await client.post('/wallet/withdraw/access').send({}).expect(403);
  await client
    .post('/wallet/withdraw')
    .send({ ...withdrawal, passcode })
    .expect(200);
  expect(Wallet.withdrawFromWallet).toHaveBeenCalledWith({
    walletId: 5,
    amount: 10,
    stripeRefundId: 're_test_mock',
    description: 'Test withdrawal',
  });
});

test('withdrawal can proceed after the member removes their passcode', async () => {
  const client = await login();
  await client.post('/wallet/withdraw/access').send({}).expect(403);
  securityCode.getMemberPasscode.mockResolvedValue({ payment_passcode_hash: null });

  await client.post('/wallet/withdraw/access').send({}).expect(200, { verified: false });
  await client.post('/wallet/withdraw').send(withdrawal).expect(200);
  expect(mockCreateStripeRefund).toHaveBeenCalledTimes(1);
});

test('checkout requires setup for accounts without a passcode', async () => {
  const client = await login();
  securityCode.getMemberPasscode.mockResolvedValue({ payment_passcode_hash: null });
  securityCode.getBudgetData.mockResolvedValue({ balance: 0, transactions: [] });

  const checkout = await client
    .post('/api/cart/checkout')
    .send({ ...order, passcode })
    .expect(403);
  expect(checkout.body.code).toBe('PASSCODE_SETUP_REQUIRED');
  expect(Cart.processCheckout).not.toHaveBeenCalled();
  await client.post('/api/budget/access').send({}).expect(200);
});
