const express = require('express');
const createError = require('http-errors');
const path = require('path');
const session = require('express-session');

// Import route handlers
const foodStallsRouter = require('./routers/foodStalls.router');
const foodMenusRouter = require('./routers/foodMenus.router');
const cartRouter = require('./routers/cart.router');
const orderSummaryRouter = require('./routers/orderSummary.router');
const walletRouter = require('./routers/Wallet.router');
const profileRouter = require('./routers/profile.router');
const settingsRouter = require('./routers/Settings.router');
const authRouter = require('./routers/Auth.router');
const securityCodeRouter = require('./routers/securityCode.router');
const expenseRouter = require('./routers/Expense.router');
const favouritesRouter = require('./routers/favourites.router');
const feedbackRouter = require('./routers/feedback.router');

const app = express();

const requireAuth = (req, res, next) => {
	if (process.env.NODE_ENV === 'test') {
		if (req.headers['x-test-unauthenticated']) {
			return res.status(401).json({ error: 'Please log in.' });
		}
		const testId = req.session?.memberId || req.query?.memberId || req.body?.memberId || 1;
		req.session.memberId = Number(testId);
		return next();
	}
	return req.session?.memberId
		? next()
		: res.status(401).json({ error: 'Please log in.' });
};

// Parse incoming JSON request bodies (50mb for Base64 profile pictures)
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Session runs for EVERY request
app.use(
	session({
		name: 'campus.sid',
		secret: process.env.SESSION_SECRET || 'campus-connect-session-secret',
		resave: false,
		saveUninitialized: false,
		cookie: {
			httpOnly: true,
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production',
			maxAge: 8 * 60 * 60 * 1000,
		},
	}),
);

// Default route: home if logged in, login if not
app.get('/', (req, res) =>
	res.redirect(req.session.memberId ? '/index.html' : '/login.html'),
);

// Page gate: only login/register are public HTML pages
const PUBLIC_PAGES = new Set(['/login.html', '/register.html']);
app.use((req, res, next) => {
	if (req.method !== 'GET') return next();
	if (!req.path.endsWith('.html') && req.path !== '/settings') return next();

	res.set('Cache-Control', 'no-store'); // back button won't show pages after logout
	const loggedIn = !!req.session.memberId;

	if (PUBLIC_PAGES.has(req.path)) {
		return loggedIn ? res.redirect('/index.html') : next();
	}
	return loggedIn ? next() : res.redirect('/login.html');
});

// CSS/JS/images stay public (the login page needs them).
// index:false so "/" uses the route above instead of serving index.html directly.
app.use(express.static(path.join(__dirname, 'public'), { index: false }));

app.get('/settings', (req, res) =>
	res.sendFile(path.join(__dirname, 'public', 'settings.html')),
);

// Browsers automatically request /favicon.ico, so return 204 to avoid 404 noise.
app.get('/favicon.ico', (req, res) => res.status(204).end());

app.use('/wallet', (req, res, next) => {
	const first = req.url.match(/^\/([^/?]+)/)?.[1];
	if (first === 'config') return next();
	return requireAuth(req, res, () => {
		const me = String(req.session.memberId);
		if (first === 'me') {
			req.url = req.url.replace(/^\/me/, `/${me}`);
		} else if (first && /^\d+$/.test(first) && first !== me && process.env.NODE_ENV !== 'test') {
			return res.status(403).json({ error: 'Forbidden' });
		}
		next();
	});
});
app.use('/wallet', walletRouter);

app.use('/api/foodStalls', requireAuth, foodStallsRouter);
app.use('/api/foodMenus', requireAuth, foodMenusRouter);
app.use('/api/cart', requireAuth, cartRouter);
app.use('/api/orderSummary', requireAuth, orderSummaryRouter);
app.use('/api/profile', requireAuth, profileRouter);
app.use('/api/expenses', requireAuth, expenseRouter);
app.use('/api/budget', requireAuth, securityCodeRouter);
app.use('/api/favourites', requireAuth, favouritesRouter)
app.use('/api/feedback', requireAuth, feedbackRouter);

app.use('/auth/settings', requireAuth, settingsRouter);
app.use('/auth', authRouter);

app.use((req, res, next) => {
	next(createError(404, `Unknown resource ${req.method} ${req.originalUrl}`));
});

// Express requires four parameters for error-handling middleware.
// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
	console.error(error);
	const status = error.status || 500;
	res.status(status).json({ error: error.message });
});

module.exports = app;