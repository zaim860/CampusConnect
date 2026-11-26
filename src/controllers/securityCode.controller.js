const bcrypt = require('bcryptjs');
const securityCodeModel = require('../models/securityCode.model');

const maxAttempts = 5;
const retryWindow = 5 * 60 * 1000;
const walletAccessDuration = 10 * 60 * 1000;
const attemptsByMember = new Map();

function getAttemptWindow(memberId) {
  let attemptWindow = attemptsByMember.get(memberId);
  if (!attemptWindow) {
    attemptWindow = { attempts: 0, expiresAt: Date.now() + retryWindow };
    attemptWindow.timer = setTimeout(() => attemptsByMember.delete(memberId), retryWindow).unref();
    attemptsByMember.set(memberId, attemptWindow);
  }
  return attemptWindow;
}

function requirePasscode({ required = false, walletAction } = {}) {
  return async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const memberId = req.session?.memberId;
    if (!memberId) return res.status(401).json({ error: 'Please log in.' });

    const member = await securityCodeModel.getMemberPasscode(memberId);
    if (!member) return res.status(401).json({ error: 'Please log in.' });

    const passcodeHash = member.payment_passcode_hash;
    res.locals.paymentPasscodeHash = passcodeHash;
    if (!passcodeHash) {
      if (!required) return next();
      return res.status(403).json({
        code: 'PASSCODE_SETUP_REQUIRED',
        error: 'Set a six-digit payment passcode in Settings to continue.',
      });
    }

    const passcode = req.body?.passcode;
    if (passcode === undefined) {
      const access = walletAction && req.session.walletPasscodeAccess?.[walletAction];
      if (access?.hash === passcodeHash && access.expiresAt > Date.now()) {
        return next();
      }
      return res.status(403).json({ code: 'PASSCODE_REQUIRED' });
    }
    if (
      !req.is('application/json') ||
      typeof passcode !== 'string' ||
      !/^[0-9]{6}$/.test(passcode)
    ) {
      return res.status(400).json({ error: 'Enter your six-digit security code.' });
    }

    const attemptWindow = getAttemptWindow(memberId);
    if (attemptWindow.attempts >= maxAttempts) {
      const retryAfter = Math.max(1, Math.ceil((attemptWindow.expiresAt - Date.now()) / 1000));
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
    }

    attemptWindow.attempts += 1;
    if (!(await bcrypt.compare(passcode, passcodeHash))) {
      return res.status(403).json({ error: 'Incorrect security code. Try again.' });
    }
    if (attemptsByMember.get(memberId) === attemptWindow) {
      clearTimeout(attemptWindow.timer);
      attemptsByMember.delete(memberId);
    }
    next();
  };
}

function grantWalletAccess(walletAction) {
  return (req, res) => {
    const hash = res.locals.paymentPasscodeHash;
    if (!hash) return res.json({ verified: false });

    req.session.walletPasscodeAccess ??= {};
    req.session.walletPasscodeAccess[walletAction] = {
      hash,
      expiresAt: Date.now() + walletAccessDuration,
    };
    res.json({ verified: true });
  };
}

async function getBudgetAccess(req, res) {
  const budget = await securityCodeModel.getBudgetData(
    req.session.memberId,
    res.locals.paymentPasscodeHash,
  );
  if (!budget) {
    return res.status(409).json({ error: 'Your account settings changed. Reload Budget Tracker.' });
  }
  return res.json(budget);
}

module.exports = { requirePasscode, grantWalletAccess, getBudgetAccess };
