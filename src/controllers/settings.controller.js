const bcrypt = require('bcryptjs');
const settingsModel = require('../models/settings.model');

function publicSettings(member) {
  return {
    username: member.username,
    email: member.email,
    phoneLastDigits: member.phone_last_digits,
    hasPaymentPasscode: member.has_payment_passcode,
  };
}

async function getSettings(req, res) {
  const member = await settingsModel.getMemberSettings(req.session.memberId);
  if (!member) return res.status(401).json({ error: 'Please log in.' });
  res.json({ settings: publicSettings(member) });
}

async function updateSettings(req, res) {
  if (!req.is('application/json')) {
    return res.status(415).json({ error: 'Send settings as JSON.' });
  }

  const { field, value, currentPassword } = req.body ?? {};
  if (
    !settingsModel.isEditableField(field) ||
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
  const member = await settingsModel.getMemberPasswordHash(memberId);
  if (!member) return res.status(401).json({ error: 'Please log in.' });
  if (!(await bcrypt.compare(currentPassword, member.password_hash))) {
    return res.status(403).json({ error: 'Current password is incorrect.' });
  }
  if (field === 'password' || (field === 'paymentPasscode' && value !== null)) {
    newValue = await bcrypt.hash(value, 12);
  }

  try {
    const updated = await settingsModel.updateMemberSettings(
      memberId,
      field,
      newValue,
      member.password_hash,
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
}

module.exports = { getSettings, updateSettings };
