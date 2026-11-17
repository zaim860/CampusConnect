const pool = require('./db');

async function createMember(username, email, passwordHash) {
	const { rows } = await pool.query(
		`WITH new_member AS (
			INSERT INTO member (username, email, password_hash)
			VALUES ($1, $2, $3)
			RETURNING member_id, username, email
		),
		new_wallet AS (
			INSERT INTO wallet (member_id)
			SELECT member_id FROM new_member
		),
		new_cart AS (
			INSERT INTO cart (member_id)
			SELECT member_id FROM new_member
		)
		SELECT member_id, username, email FROM new_member`,
		[username, email, passwordHash],
	);

	return rows[0];
}

async function findActiveMemberByEmail(email) {
	const { rows } = await pool.query(
		`SELECT member_id, username, email, password_hash
		FROM member
		WHERE email = $1 AND is_active = TRUE`,
		[email],
	);

	return rows[0];
}

async function findActiveMemberById(memberId) {
	const { rows } = await pool.query(
		`SELECT member_id, username, email
		FROM member
		WHERE member_id = $1 AND is_active = TRUE`,
		[memberId],
	);

	return rows[0];
}

module.exports = {
	createMember,
	findActiveMemberByEmail,
	findActiveMemberById,
};