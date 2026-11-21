const securityCodeMarkup = `
    <div class="budget-access-status" id="budgetStatus">
      <p id="budgetStatusMessage" role="status">Checking Budget Tracker access…</p>
      <button class="budget-unlock" id="budgetRetry" type="button" hidden>Try again</button>
    </div>

    <dialog class="budget-lock" id="budgetLock" aria-labelledby="budgetLockTitle" aria-describedby="budgetLockHelp">
      <span class="budget-lock-icon" aria-hidden="true"><i class="fa-solid fa-lock"></i></span>
      <h1 id="budgetLockTitle">Unlock Budget Tracker</h1>
      <p id="budgetLockHelp">Enter the six-digit security code you set in Settings.</p>

      <form id="budgetUnlockForm">
        <label for="budgetPasscode">Security code</label>
        <div class="budget-code">
          <div class="budget-code-slots" aria-hidden="true">
            <span></span><span></span><span></span><span></span><span></span><span></span>
          </div>
          <input id="budgetPasscode" type="password" inputmode="numeric" autocomplete="off" autofocus />
        </div>
        <p class="budget-lock-error" id="budgetLockError" role="alert"></p>
        <div class="budget-lock-actions">
          <a class="budget-lock-back" href="/">Back</a>
          <button class="budget-unlock" id="budgetUnlockButton" type="submit" disabled>Unlock</button>
        </div>
        <a class="budget-lock-settings" href="/settings">Forgot your code?</a>
      </form>
    </dialog>
`;

window.protectBudget = function (renderBudget) {
  const dashboard = document.getElementById('budgetDashboard');
  dashboard.insertAdjacentHTML('beforebegin', securityCodeMarkup);
  const status = document.getElementById('budgetStatus');
  const statusMessage = document.getElementById('budgetStatusMessage');
  const retryButton = document.getElementById('budgetRetry');
  const lock = document.getElementById('budgetLock');
  const unlockForm = document.getElementById('budgetUnlockForm');
  const passcodeInput = document.getElementById('budgetPasscode');
  const codeSlots = lock.querySelectorAll('.budget-code-slots span');
  const lockError = document.getElementById('budgetLockError');
  const unlockButton = document.getElementById('budgetUnlockButton');
  let accessRequest;

  function updateCodeSlots() {
    passcodeInput.value = passcodeInput.value.replace(/[^0-9]/g, '').slice(0, codeSlots.length);
    const length = passcodeInput.value.length;
    codeSlots.forEach((slot, index) => {
      slot.classList.toggle('filled', index < length);
      slot.classList.toggle('current', index === Math.min(length, codeSlots.length - 1));
    });
    unlockButton.disabled = length !== codeSlots.length || Boolean(accessRequest);
  }

  async function checkBudgetAccess(passcode) {
    const request = new AbortController();
    accessRequest = request;
    updateCodeSlots();
    passcodeInput.readOnly = true;
    lockError.textContent = '';

    try {
      const response = await fetch('/api/budget/access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
        signal: request.signal,
      });
      if (response.status === 401) {
        window.location.replace('/login.html');
        return;
      }

      const data = await response.json();
      if (request.signal.aborted) return;
      if (response.status === 403 && data.code === 'PASSCODE_REQUIRED') {
        status.hidden = true;
        lock.showModal();
        return;
      }
      if (!response.ok) {
        const message = response.status < 500 && data.error;
        throw new Error(message || "Couldn't load Budget Tracker. Try again.");
      }

      renderBudget(data);
      passcodeInput.value = '';
      const unlocked = lock.open;
      if (unlocked) lock.close();
      status.hidden = true;
      dashboard.hidden = false;
      if (unlocked) document.getElementById('walletTitle').focus();
    } catch (error) {
      if (request.signal.aborted) return;
      if (lock.open) {
        lockError.textContent = error.message;
        passcodeInput.value = '';
        passcodeInput.focus();
      } else {
        statusMessage.textContent = error.message;
        retryButton.hidden = false;
      }
    } finally {
      if (accessRequest === request) {
        accessRequest = undefined;
        passcodeInput.readOnly = false;
        updateCodeSlots();
      }
    }
  }

  function openBudget() {
    if (lock.open) lock.close();
    passcodeInput.value = '';
    dashboard.hidden = true;
    status.hidden = false;
    retryButton.hidden = true;
    statusMessage.textContent = 'Checking Budget Tracker access…';
    checkBudgetAccess();
  }

  passcodeInput.addEventListener('input', updateCodeSlots);
  unlockForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!unlockButton.disabled) checkBudgetAccess(passcodeInput.value);
  });
  lock.addEventListener('cancel', (event) => {
    event.preventDefault();
    window.location.assign('/');
  });
  retryButton.addEventListener('click', openBudget);
  window.addEventListener('pagehide', () => {
    accessRequest?.abort();
    dashboard.hidden = true;
    passcodeInput.value = '';
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) openBudget();
  });
  openBudget();
};
