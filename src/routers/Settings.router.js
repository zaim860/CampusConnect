const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../models/db');

const router = express.Router();
const editableColumns = new Map([
  ['username', 'username'],
  ['password', 'password_hash'],
  ['phoneNumber', 'phone_number'],
  ['paymentPasscode', 'payment_passcode_hash'],
]);

const settingsColumns = `username, email, RIGHT(phone_number, 2) AS phone_last_digits,
  payment_passcode_hash IS NOT NULL AS has_payment_passcode`;

function publicSettings(member) {
  return {
    username: member.username,
    email: member.email,
    phoneLastDigits: member.phone_last_digits,
    hasPaymentPasscode: member.has_payment_passcode,
  };
}

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!req.session?.memberId) {
    return res.status(401).json({ error: 'Please log in.' });
  }
  next();
});

router.get('/', async (req, res) => {
  const {
    rows: [member],
  } = await db.query(
    `SELECT ${settingsColumns} FROM member WHERE member_id = $1 AND is_active = TRUE`,
    [req.session.memberId],
  );
  if (!member) return res.status(401).json({ error: 'Please log in.' });
  res.json({ settings: publicSettings(member) });
});

router.patch('/', async (req, res) => {
  if (!req.is('application/json')) {
    return res.status(415).json({ error: 'Send settings as JSON.' });
  }

  const { field, value, currentPassword } = req.body ?? {};
  const column = editableColumns.get(field);
  if (
    !column ||
    (typeof value !== 'string' && !(field === 'paymentPasscode' && value === null)) ||
    typeof currentPassword !== 'string' ||
    !currentPassword ||
    bcrypt.truncates(currentPassword)
  ) {
    return res.status(400).json({ error: 'Enter the new value and your current password.' });
  }

  let newValue = value;
  if (field === 'username') {
    newValue = value.trim();
    if (newValue.length < 3 || newValue.length > 50) {
      return res.status(400).json({ error: 'Username must be between 3 and 50 characters.' });
    }
  }
  if (field === 'phoneNumber') {
    const number = value.trim().replace(/[ ()-]/g, '');
    if (value.trim() && (value.length > 24 || !/^\+?[0-9]{7,15}$/.test(number))) {
      return res.status(400).json({ error: 'Enter a phone number with 7 to 15 digits.' });
    }
    newValue = number || null;
  }
  if (field === 'paymentPasscode' && value !== null && !/^[0-9]{6}$/.test(value)) {
    return res.status(400).json({ error: 'Enter a six-digit payment passcode.' });
  }
  if (field === 'password' && (value.length < 8 || bcrypt.truncates(value))) {
    return res
      .status(400)
      .json({ error: 'Password must be at least 8 characters and at most 72 bytes.' });
  }

  const memberId = req.session.memberId;
  const {
    rows: [member],
  } = await db.query('SELECT password_hash FROM member WHERE member_id = $1 AND is_active = TRUE', [
    memberId,
  ]);
  if (!member) return res.status(401).json({ error: 'Please log in.' });
  if (!(await bcrypt.compare(currentPassword, member.password_hash))) {
    return res.status(403).json({ error: 'Current password is incorrect.' });
  }
  if (field === 'password' || (field === 'paymentPasscode' && value !== null)) {
    newValue = await bcrypt.hash(value, 12);
  }

  try {
    const {
      rows: [updated],
    } = await db.query(
      `UPDATE member SET ${column} = $1
       WHERE member_id = $2 AND password_hash = $3 AND is_active = TRUE
       RETURNING ${settingsColumns}`,
      [newValue, memberId, member.password_hash],
    );
    if (!updated) {
      return res
        .status(409)
        .json({ error: 'Your account changed. Try again with your current password.' });
    }
    res.json({ settings: publicSettings(updated) });
  } catch (error) {
    if (field === 'username' && error.code === '23505') {
      return res.status(409).json({ error: 'That username is already registered.' });
    }
    throw error;
  }
});

module.exports = router;
