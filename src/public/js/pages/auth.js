const form = document.querySelector('#auth-form');
const errorMessage = document.querySelector('#auth-error');
const successMessage = document.querySelector('#auth-success');
const submitButton = form.querySelector('button[type="submit"]');
const action = form.dataset.action;

if (
	successMessage &&
	new URLSearchParams(window.location.search).get('registered') === '1'
) {
	successMessage.textContent = 'Account created. You can now log in.';
	successMessage.hidden = false;
}

form.addEventListener('submit', async (event) => {
	event.preventDefault();
	errorMessage.textContent = '';

	const fields = Object.fromEntries(new FormData(form));

	if (action === 'register' && fields.password !== fields.confirmPassword) {
		errorMessage.textContent = 'Passwords do not match.';
		form.elements.confirmPassword.focus();
		return;
	}

	submitButton.disabled = true;
	const buttonLabel = submitButton.textContent;
	submitButton.textContent =
		action === 'register' ? 'Creating account…' : 'Logging in…';

	try {
		const response = await fetch(`/auth/${action}`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(fields),
		});

		const result = await response.json().catch(() => ({}));

		if (!response.ok) {
			errorMessage.textContent =
				response.status < 500 && result.error
					? result.error
					: 'Something went wrong. Please try again.';
			return;
		}

		if (result && result.member && result.member.member_id) {
			sessionStorage.setItem('member_id', String(result.member.member_id));
			localStorage.setItem('member_id', String(result.member.member_id));
		}

		window.location.assign(
			action === 'register' ? '/login.html?registered=1' : '/index.html',
		);
	} catch {
		errorMessage.textContent = 'Unable to reach the server. Please try again.';
	} finally {
		submitButton.disabled = false;
		submitButton.textContent = buttonLabel;
	}
});