const db = require('./db');

const editableColumns = new Map([
  ['username', 'username'],
  ['password', 'password_hash'],
  ['phoneNumber', 'phone_number'],
  ['paymentPasscode', 'payment_passcode_hash'],
]);

const settingsColumns = `username, email, RIGHT(phone_number, 2) AS phone_last_digits,
  payment_passcode_hash IS NOT NULL AS has_payment_passcode`;

function isEditableField(field) {
  return editableColumns.has(field);
}

async function getMemberSettings(memberId) {
  const { rows } = await db.query(
    `SELECT ${settingsColumns} FROM member WHERE member_id = $1 AND is_active = TRUE`,
    [memberId],
  );
  return rows[0];
}

async function getMemberPasswordHash(memberId) {
  const { rows } = await db.query(
    'SELECT password_hash FROM member WHERE member_id = $1 AND is_active = TRUE',
    [memberId],
  );
  return rows[0];
}

async function updateMemberSettings(memberId, field, value, currentPasswordHash) {
  const column = editableColumns.get(field);
  if (!column) throw new TypeError('Unsupported settings field');

  const { rows } = await db.query(
    `UPDATE member SET ${column} = $1
     WHERE member_id = $2 AND password_hash = $3 AND is_active = TRUE
     RETURNING ${settingsColumns}`,
    [value, memberId, currentPasswordHash],
  );
  return rows[0];
}

module.exports = {
  isEditableField,
  getMemberSettings,
  getMemberPasswordHash,
  updateMemberSettings,
};
