const dialog = document.querySelector('#settings-editor');
const form = document.querySelector('#settings-form');
const valueInput = document.querySelector('#new-value');
const confirmation = document.querySelector('#confirm-password');
const statusMessage = document.querySelector('#settings-status');
const errorMessage = document.querySelector('#editor-error');
const saveButton = document.querySelector('#editor-save');
const cancelButton = document.querySelector('#editor-cancel');
const rows = document.querySelectorAll('button[data-field]');
const valueHelp = document.querySelector('#value-help');
const valueFields = document.querySelector('#settings-value-fields');
const passcodeAction = document.querySelector('#payment-passcode');
const removePasscode = document.querySelector('#remove-passcode');

const fields = {
  username: { label: 'Username', type: 'text', autocomplete: 'username', min: 3, max: 50 },
  password: { label: 'Password', type: 'password', autocomplete: 'new-password', min: 8, max: 72 },
  phoneNumber: { label: 'Phone number', type: 'tel', autocomplete: 'tel', min: 0, max: 24 },
  paymentPasscode: {
    label: 'Payment passcode',
    type: 'password',
    autocomplete: 'off',
    min: 6,
    max: 6,
  },
};

let field;
let removingPasscode;
let settings;

if (
  document.referrer &&
  new URL(document.referrer).origin === location.origin &&
  new URL(document.referrer).pathname === '/profile.html'
) {
  document.querySelector('#settings-back').href = '/profile.html';
}

async function requestSettings(options) {
  const response = await fetch('/auth/settings', options);
  if (response.status === 401) {
    rows.forEach((row) => {
      row.disabled = true;
    });
    throw new Error('Sign in to view or change your account settings.');
  }
  if (response.status >= 500) throw new Error('Unable to load or save settings. Try again.');
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result.settings;
}

function renderSettings(account) {
  settings = account;
  document.querySelector('#username').textContent = account.username;
  document.querySelector('#email').textContent = account.email;
  document.querySelector('#phone-number').textContent = account.phoneLastDigits
    ? '\u2022\u2022\u2022\u2022 ' + account.phoneLastDigits
    : 'Optional';
  passcodeAction.textContent = account.hasPaymentPasscode ? 'Change passcode' : 'Set passcode';
  removePasscode.hidden = !account.hasPaymentPasscode;
  rows.forEach((row) => {
    row.disabled = false;
  });
}

async function loadSettings() {
  statusMessage.textContent = 'Loading account settings…';
  try {
    const account = await requestSettings();
    if (account) renderSettings(account);
    statusMessage.textContent = '';
  } catch (error) {
    statusMessage.textContent = error.message;
  }
}

rows.forEach((row) => {
  row.addEventListener('click', () => {
    field = row.dataset.field;
    removingPasscode = row.dataset.action === 'remove';
    const { label, type, autocomplete, min, max } = fields[field];
    const isPasscode = field === 'paymentPasscode';
    const isPhone = field === 'phoneNumber';
    form.reset();
    errorMessage.textContent = '';
    document.querySelector('#editor-title').textContent = isPasscode
      ? row.textContent.trim()
      : `Change ${label.toLowerCase()}`;
    saveButton.textContent = removingPasscode ? 'Remove passcode' : 'Save changes';
    document.querySelector('#value-label').textContent = `New ${label.toLowerCase()}`;
    valueFields.hidden = removingPasscode;
    valueInput.disabled = removingPasscode;
    valueInput.required = !isPhone && !removingPasscode;
    valueInput.type = type;
    valueInput.autocomplete = autocomplete;
    valueInput.minLength = min;
    valueInput.maxLength = max;
    valueInput.value = field === 'username' ? settings.username : '';
    valueInput.inputMode = isPasscode ? 'numeric' : '';
    confirmation.disabled = removingPasscode || (field !== 'password' && !isPasscode);
    confirmation.required = !confirmation.disabled;
    document.querySelector('#password-confirmation').hidden = confirmation.disabled;
    confirmation.inputMode = valueInput.inputMode;
    confirmation.maxLength = isPasscode ? 6 : 72;
    if (isPasscode) {
      valueInput.pattern = '[0-9]{6}';
    } else {
      valueInput.removeAttribute('pattern');
    }
    document.querySelector('#confirmation-label').textContent = isPasscode
      ? 'Confirm new payment passcode'
      : 'Confirm new password';
    valueHelp.textContent = isPasscode
      ? 'Use six digits. You’ll enter this passcode for checkout, wallet top-ups and withdrawals.'
      : 'Leave blank to remove your saved number.';
    valueHelp.hidden = !isPasscode && !isPhone;
    dialog.showModal();
  });
});

cancelButton.addEventListener('click', () => dialog.close());
dialog.addEventListener('cancel', (event) => {
  if (saveButton.disabled) event.preventDefault();
});
dialog.addEventListener('close', () => form.reset());

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (saveButton.disabled) return;
  errorMessage.textContent = '';
  const { value, currentPassword } = Object.fromEntries(new FormData(form));

  if (!confirmation.disabled && value !== confirmation.value) {
    errorMessage.textContent = 'The confirmation does not match.';
    confirmation.focus();
    return;
  }

  saveButton.disabled = true;
  cancelButton.disabled = true;
  try {
    const account = await requestSettings({
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ field, value: removingPasscode ? null : value, currentPassword }),
    });
    if (account) {
      renderSettings(account);
      dialog.close();
      statusMessage.textContent = removingPasscode
        ? 'Payment passcode removed.'
        : `${fields[field].label} updated.`;
      if (removingPasscode) passcodeAction.focus();
    }
  } catch (error) {
    errorMessage.textContent = error.message;
  } finally {
    saveButton.disabled = false;
    cancelButton.disabled = false;
  }
});

loadSettings();
