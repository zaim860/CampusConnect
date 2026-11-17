const express = require('express');
const bcrypt = require('bcryptjs');
const Member = require('../models/Member.model');

const router = express.Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const invalidLogin = 'Invalid email or password.';

router.post('/register', async (req, res) => {
	const { username, email, password, confirmPassword } = req.body ?? {};

	if (
		typeof username !== 'string' ||
		typeof email !== 'string' ||
		typeof password !== 'string' ||
		typeof confirmPassword !== 'string'
	) {
		return res.status(400).json({ error: 'Please complete all fields.' });
	}

	const cleanUsername = username.trim();
	const cleanEmail = email.trim().toLowerCase();

	if (cleanUsername.length < 3 || cleanUsername.length > 50) {
		return res.status(400).json({
			error: 'Username must be between 3 and 50 characters.',
		});
	}

	if (cleanEmail.length > 100 || !emailPattern.test(cleanEmail)) {
		return res.status(400).json({ error: 'Enter a valid email address.' });
	}

	if (password.length < 8 || bcrypt.truncates(password)) {
		return res.status(400).json({
			error: 'Password must be at least 8 characters and at most 72 bytes.',
		});
	}

	if (password !== confirmPassword) {
		return res.status(400).json({ error: 'Passwords do not match.' });
	}

	try {
		const passwordHash = await bcrypt.hash(password, 12);
		const member = await Member.createMember(
			cleanUsername,
			cleanEmail,
			passwordHash,
		);

		return res.status(201).json({ member });
	} catch (error) {
		if (error.code === '23505') {
			return res.status(409).json({
				error: 'That username or email is already registered.',
			});
		}

		console.error('Registration failed:', error.code || error.name);
		return res.status(500).json({
			error: 'Unable to create your account. Please try again.',
		});
	}
});

router.post('/login', async (req, res, next) => {
	const { email, password } = req.body ?? {};

	if (typeof email !== 'string' || typeof password !== 'string') {
		return res.status(400).json({ error: 'Enter your email and password.' });
	}

	const cleanEmail = email.trim().toLowerCase();

	if (
		cleanEmail.length > 100 ||
		!emailPattern.test(cleanEmail) ||
		!password ||
		bcrypt.truncates(password)
	) {
		return res.status(401).json({ error: invalidLogin });
	}

	const member = await Member.findActiveMemberByEmail(cleanEmail);

	if (!member || !(await bcrypt.compare(password, member.password_hash))) {
		return res.status(401).json({ error: invalidLogin });
	}

	req.session.regenerate((error) => {
		if (error) return next(error);

		req.session.memberId = member.member_id;

		req.session.save((saveError) => {
			if (saveError) return next(saveError);

			return res.json({
				member: {
					member_id: member.member_id,
					username: member.username,
					email: member.email,
				},
			});
		});
	});
});

router.get('/me', async (req, res) => {
	res.set('Cache-Control', 'no-store');

	if (!req.session.memberId) {
		return res.status(401).json({ error: 'Please log in.' });
	}

	const member = await Member.findActiveMemberById(req.session.memberId);

	if (!member) {
		return res.status(401).json({ error: 'Please log in.' });
	}

	return res.json({ member });
});

router.post('/logout', (req, res, next) => {
	req.session.destroy((error) => {
		if (error) return next(error);

		res.clearCookie('campus.sid', {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production',
		});

		return res.status(204).end();
	});
});

module.exports = router;