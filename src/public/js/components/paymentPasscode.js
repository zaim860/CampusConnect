(() => {
  async function request(endpoint, body) {
    let response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch {
      throw new Error('Unable to reach the server. Try again.');
    }

    const data = await response.json().catch(() => ({}));
    if (response.status === 401) window.location.assign('/login.html');
    if (!response.ok) {
      const message = response.status < 500 && data.error;
      const error = new Error(message || 'Unable to complete the request. Try again.');
      error.code = data.code;
      throw error;
    }
    return data;
  }

  function prompt({ title, actionLabel, submit }) {
    const dialog = document.createElement('dialog');
    dialog.className = 'passcode-dialog';
    dialog.setAttribute('aria-labelledby', 'payment-passcode-title');
    dialog.setAttribute('aria-describedby', 'payment-passcode-help');
    dialog.innerHTML = `
      <span class="passcode-icon" aria-hidden="true"><i class="fa-solid fa-lock"></i></span>
      <h1 id="payment-passcode-title"></h1>
      <p id="payment-passcode-help">Enter your six-digit payment passcode.</p>
      <form>
        <label for="payment-passcode-input">Payment passcode</label>
        <div class="passcode-input">
          <div class="passcode-slots" aria-hidden="true">
            <span></span><span></span><span></span><span></span><span></span><span></span>
          </div>
          <input id="payment-passcode-input" type="password" inputmode="numeric" autocomplete="off" autofocus />
        </div>
        <p class="passcode-error" role="alert"></p>
        <div class="passcode-actions">
          <button class="passcode-cancel" type="button">Cancel</button>
          <button class="passcode-submit" type="submit" disabled></button>
        </div>
        <a class="passcode-settings" href="/settings">Set or change passcode</a>
      </form>`;

    const form = dialog.querySelector('form');
    const input = dialog.querySelector('input');
    const slots = dialog.querySelectorAll('.passcode-slots span');
    const errorMessage = dialog.querySelector('.passcode-error');
    const submitButton = dialog.querySelector('.passcode-submit');
    const cancelButton = dialog.querySelector('.passcode-cancel');
    const settingsLink = dialog.querySelector('.passcode-settings');
    let submitting = false;

    dialog.querySelector('h1').textContent = title;
    submitButton.textContent = actionLabel;

    function updateSlots() {
      input.value = input.value.replace(/[^0-9]/g, '').slice(0, slots.length);
      const length = input.value.length;
      slots.forEach((slot, index) => {
        slot.classList.toggle('filled', index < length);
        slot.classList.toggle('current', index === Math.min(length, slots.length - 1));
      });
      submitButton.disabled = submitting || length !== slots.length;
    }

    return new Promise((resolve) => {
      function finish(result) {
        input.value = '';
        dialog.close();
        dialog.remove();
        resolve(result);
      }

      dialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        if (!submitting) finish(null);
      });
      cancelButton.addEventListener('click', () => finish(null));
      input.addEventListener('input', updateSlots);
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (submitButton.disabled) return;

        submitting = true;
        input.readOnly = true;
        cancelButton.disabled = true;
        settingsLink.inert = true;
        submitButton.textContent = 'Verifying…';
        errorMessage.textContent = '';
        updateSlots();

        try {
          finish(await submit(input.value));
        } catch (error) {
          submitting = false;
          input.readOnly = false;
          cancelButton.disabled = false;
          settingsLink.inert = false;
          submitButton.textContent = actionLabel;
          errorMessage.textContent = error.message;
          input.value = '';
          updateSlots();
          input.focus();
        }
      });

      document.body.append(dialog);
      updateSlots();
      dialog.showModal();
    });
  }

  window.paymentPasscode = { prompt, request };

  const walletButtons = document.querySelectorAll('[data-wallet-action]');
  walletButtons.forEach((button) => {
    const action = button.dataset.walletAction;
    const destination = `/${action}.html`;
    const title = action === 'withdraw' ? 'Verify withdrawal' : 'Verify wallet top-up';
    const requestAccess = (passcode) => request(`/wallet/${action}/access`, { passcode });

    button.addEventListener('click', async () => {
      walletButtons.forEach((walletButton) => {
        walletButton.disabled = true;
      });
      try {
        await requestAccess();
        window.location.assign(destination);
        return;
      } catch (error) {
        if (error.code !== 'PASSCODE_REQUIRED') {
          window.alert(error.message);
          return;
        }
      } finally {
        walletButtons.forEach((walletButton) => {
          walletButton.disabled = false;
        });
      }

      button.focus();
      const verified = await prompt({
        title,
        actionLabel: 'Continue',
        submit: requestAccess,
      });
      if (verified) window.location.assign(destination);
    });
  });
})();
