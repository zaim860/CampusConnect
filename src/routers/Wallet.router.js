require('dotenv').config({path: '.env.dev', quiet: true});
const express = require('express');
const router = express.Router();
const {
  getWalletByMemberId,
  getLatestStripePayment,
  getTransactionsByMemberId,
  topUpWallet,
  withdrawFromWallet,
  getBudgetGoalByMemberId,
  updateWeeklyBudget,
} = require('../models/Wallet.model');
const { grantWalletAccess, requirePasscode } = require('../controllers/securityCode.controller');

// Initialize Stripe client
const stripeKey = process.env.STRIPE_SECRET_KEY || '';
const stripe = stripeKey ? require('stripe')(stripeKey) : null;
const CURRENCY = (process.env.CURRENCY || 'sgd').toLowerCase();
const authorizeTopUp = requirePasscode({ walletAction: 'topup' });
const authorizeWithdrawal = requirePasscode({ walletAction: 'withdraw' });

/**
 * Helper to resolve the authenticated member ID.
 */
function resolveMemberId(req) {
  if (req.session && req.session.memberId) return Number(req.session.memberId);
  if (req.session && req.session.member_id) return Number(req.session.member_id);
  if (req.user && req.user.member_id) return Number(req.user.member_id);
  if (req.body && req.body.memberId) return Number(req.body.memberId);
  if (req.query && req.query.memberId) return Number(req.query.memberId);
  return null;
}

router.get('/config', (req, res) => {
  res.status(200).json({
    isConfigured: Boolean(stripe && !stripeKey.includes('placeholder')),
    currency: CURRENCY.toUpperCase(),
  });
});

router.get('/budget-goal', async (req, res, next) => {
  try {
    const memberId = resolveMemberId(req);
    if (!memberId) {
      return res.status(401).json({ error: 'Please log in.' });
    }

    const goal = await getBudgetGoalByMemberId(memberId);
    res.status(200).json(goal);
  } catch (err) {
    next(err);
  }
});

router.put('/budget-goal', async (req, res, next) => {
  try {
    const memberId = resolveMemberId(req);
    if (!memberId) {
      return res.status(401).json({ error: 'Please log in.' });
    }

    const { weeklyBudget } = req.body;
    const parsedBudget = parseFloat(weeklyBudget);

    if (isNaN(parsedBudget) || parsedBudget < 1.0) {
      return res.status(400).json({ error: 'Weekly budget must be at least $1.00' });
    }
    if (parsedBudget > 5000.0) {
      return res.status(400).json({ error: 'Weekly budget cannot exceed $5,000.00' });
    }

    const updatedWallet = await updateWeeklyBudget(memberId, parsedBudget);
    const summary = await getBudgetGoalByMemberId(memberId);

    res.status(200).json({
      success: true,
      wallet: updatedWallet,
      summary,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /wallet/:memberId
 * Retrieve wallet balance for a member and info on refundable Stripe deposits.
 */
router.get('/:memberId', async (req, res, next) => {
  try {
    const memberId = req.params.memberId === 'me' ? resolveMemberId(req) : Number(req.params.memberId);
    if (!memberId) {
      return res.status(req.params.memberId === 'me' ? 401 : 400).json({ error: req.params.memberId === 'me' ? 'Please log in.' : 'Invalid member ID' });
    }
    if (isNaN(memberId)) {
      return res.status(400).json({ error: 'Invalid member ID' });
    }

    const wallet = await getWalletByMemberId(memberId);
    const latestDeposit = await getLatestStripePayment(wallet.wallet_id);

    res.status(200).json({
      ...wallet,
      hasStripeDeposit: Boolean(latestDeposit && latestDeposit.stripe_reference_id),
      latestDepositAmount: latestDeposit ? parseFloat(latestDeposit.trsc_amt) : 0,
      latestStripeRef: latestDeposit ? latestDeposit.stripe_reference_id : null,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /wallet/:memberId/transactions
 * Retrieve a member's transaction history (newest first) for the budget page.
 */
router.get('/:memberId/transactions', async (req, res, next) => {
  try {
    const memberId = req.params.memberId === 'me' ? resolveMemberId(req) : Number(req.params.memberId);
    if (!memberId) {
      return res.status(req.params.memberId === 'me' ? 401 : 400).json({ error: req.params.memberId === 'me' ? 'Please log in.' : 'Invalid member ID' });
    }
    if (isNaN(memberId)) {
      return res.status(400).json({ error: 'Invalid member ID' });
    }

    const transactions = await getTransactionsByMemberId(memberId);
    res.status(200).json(transactions);
  } catch (err) {
    next(err);
  }
});

router.post('/topup/access', requirePasscode(), grantWalletAccess('topup'));

/**
 * POST /wallet/topup/create-session
 * Create a Stripe Checkout session with custom price range.
 */
router.post('/topup/create-session', authorizeTopUp, async (req, res, next) => {
  try {
    if (!stripe) {
      return res.status(500).json({
        error: 'Stripe is not configured. Please set STRIPE_SECRET_KEY in your environment.',
      });
    }

    const { amount, description } = req.body;
    const memberId = resolveMemberId(req);
    if (!memberId) {
      return res.status(401).json({ error: 'Please log in.' });
    }
    const parsedAmount = parseFloat(amount);

    // Validate custom price range (min $1.00, max $1000.00)
    if (isNaN(parsedAmount) || parsedAmount < 1.0) {
      return res.status(400).json({ error: 'Top-up amount must be at least $1.00' });
    }
    if (parsedAmount > 1000.0) {
      return res.status(400).json({ error: 'Top-up amount cannot exceed $1,000.00' });
    }

    const wallet = await getWalletByMemberId(memberId);
    const origin = req.headers.origin || `http://localhost:${process.env.PORT || 3000}`;
    const unitAmount = Math.round(parsedAmount * 100);
    const topupDesc = description || `Student Wallet Top-Up (Member #${memberId})`;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: CURRENCY,
            product_data: {
              name: 'Student Budget Wallet Top-Up',
              description: topupDesc,
            },
            unit_amount: unitAmount,
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      metadata: {
        memberId: String(memberId),
        walletId: String(wallet.wallet_id),
        amount: parsedAmount.toFixed(2),
        currency: CURRENCY.toUpperCase(),
      },
      success_url: `${origin}/topup-success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/topup-cancel.html`,
      billing_address_collection: 'auto',
    });

    res.status(200).json({
      url: session.url,
      sessionId: session.id,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /wallet/topup/verify
 * Verifies a completed Stripe Checkout session and updates the wallet balance in PostgreSQL.
 */
router.get('/topup/verify', async (req, res, next) => {
  try {
    const { session_id: sessionId } = req.query;

    if (!sessionId) {
      return res.status(400).json({ error: 'Missing session_id parameter' });
    }

    if (!stripe) {
      return res.status(500).json({ error: 'Stripe is not configured' });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.payment_status !== 'paid') {
      return res.status(400).json({
        error: 'Payment not completed',
        status: session.payment_status,
      });
    }

    const walletId = Number(session.metadata.walletId);
    const amount = parseFloat(session.metadata.amount);

    if (!walletId || isNaN(amount)) {
      return res.status(400).json({ error: 'Invalid session metadata' });
    }

    // Atomically top up wallet balance and record into transaction table
    const result = await topUpWallet({
      walletId,
      amount,
      stripeReferenceId: session.id,
      description: `Stripe Wallet Deposit ($${amount.toFixed(2)} ${session.currency.toUpperCase()})`,
    });

    console.log(`[Top-Up Verified] Credited $${amount.toFixed(2)} to wallet ${walletId}. Session: ${session.id}`);

    res.status(200).json({
      success: true,
      wallet: result.wallet,
      transaction: result.transaction,
      amount,
      isDuplicate: result.isDuplicate,
      currency: session.currency.toUpperCase(),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/withdraw/access', requirePasscode(), grantWalletAccess('withdraw'));

/**
 * POST /wallet/withdraw
 * Withdraws money by issuing a Stripe Refund to the student's test card,
 * and deduct balance in PostgreSQL.
 */
router.post('/withdraw', authorizeWithdrawal, async (req, res, next) => {
  try {
    if (!stripe) {
      return res.status(500).json({
        error: 'Stripe is not configured. Please ensure STRIPE_SECRET_KEY is set in your environment.',
      });
    }

    const { amount, description } = req.body;
    const memberId = resolveMemberId(req);
    if (!memberId) {
      return res.status(401).json({ error: 'Please log in.' });
    }
    const parsedAmount = parseFloat(amount);

    if (isNaN(parsedAmount) || parsedAmount < 1.0) {
      return res.status(400).json({ error: 'Withdrawal amount must be at least $1.00' });
    }

    const wallet = await getWalletByMemberId(memberId);
    const currentBalance = parseFloat(wallet.wallet_balance);

    if (currentBalance < parsedAmount) {
      return res.status(400).json({
        error: `Insufficient wallet balance. Available balance: $${currentBalance.toFixed(2)} ${CURRENCY.toUpperCase()}.`,
      });
    }

    // Look up previous Stripe top-up transaction from the database
    const latestDeposit = await getLatestStripePayment(wallet.wallet_id);

    if (!latestDeposit || !latestDeposit.stripe_reference_id) {
      return res.status(400).json({
        error: 'No Stripe deposit found on record to refund against. To test Stripe refunds, you must first complete at least one top-up with Stripe on /topup.html so there is a payment in your Stripe account to refund.',
      });
    }

    console.log(`[Withdrawal] Request to refund $${parsedAmount.toFixed(2)} ${CURRENCY.toUpperCase()} for wallet #${wallet.wallet_id}`);
    console.log(`[Withdrawal] Found prior Stripe deposit: ${latestDeposit.stripe_reference_id} ($${latestDeposit.trsc_amt})`);

    // Retrieve the PaymentIntent ID from the Checkout Session
    let paymentIntentId = latestDeposit.stripe_reference_id;
    if (paymentIntentId.startsWith('cs_')) {
      const session = await stripe.checkout.sessions.retrieve(paymentIntentId);
      paymentIntentId = typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id;
    }

    if (!paymentIntentId) {
      return res.status(400).json({
        error: `Could not find a valid Stripe Payment Intent on session ${latestDeposit.stripe_reference_id}.`,
      });
    }

    console.log(`[Withdrawal] Calling Stripe Refund API for PaymentIntent: ${paymentIntentId}`);

    // Call Stripe Refund API
    let refund;
    try {
      refund = await stripe.refunds.create({
        payment_intent: paymentIntentId,
        amount: Math.round(parsedAmount * 100), // in cents
      });
      console.log(`[Withdrawal] Stripe Refund created successfully! Refund ID: ${refund.id}, Status: ${refund.status}`);
    } catch (stripeErr) {
      console.error('[Withdrawal] Stripe Refund API Failed:', stripeErr.message);
      return res.status(400).json({
        error: `Stripe Refund Error: ${stripeErr.message}`,
      });
    }

    // Deduct balance in PostgreSQL and log WITHDRAWAL transaction
    const withdrawDesc = description || `Stripe Card Refund (${refund.id})`;

    const result = await withdrawFromWallet({
      walletId: wallet.wallet_id,
      amount: parsedAmount,
      stripeRefundId: refund.id,
      description: withdrawDesc,
    });

    res.status(200).json({
      success: true,
      wallet: result.wallet,
      transaction: result.transaction,
      refundId: refund.id,
      amount: parsedAmount,
      currency: CURRENCY.toUpperCase(),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
