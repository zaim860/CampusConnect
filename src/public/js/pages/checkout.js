let checkoutItems = [];
let walletBalance = 0;
let subtotal = 0;
let appliedVoucher = 'NONE';

document.addEventListener('DOMContentLoaded', () => {
    loadCheckoutData();

    document.getElementById('apply-voucher-btn').addEventListener('click', applyVoucher);
    document.getElementById('voucher-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            applyVoucher();
        }
    });

    document.getElementById('pickup-time-select').addEventListener('change', (e) => {
        document.getElementById('pickup-estimate').textContent = `Selected Pickup: ${e.target.value}`;
    });

    document.getElementById('place-order-btn').addEventListener('click', placeOrder);
});

async function loadCheckoutData() {
    try {
        const [cartRes, profileRes] = await Promise.all([
            fetch('/api/cart/data', { cache: 'no-store' }),
            fetch('/api/profile/data', { cache: 'no-store' })
        ]);

        if (cartRes.status === 401 || profileRes.status === 401) {
            window.location.assign('/login.html');
            return;
        }

        const cartData = await cartRes.json();
        const profileData = await profileRes.json();

        const selectedIds = JSON.parse(sessionStorage.getItem('checkoutItemIds') || '[]');
        checkoutItems = selectedIds.length > 0
            ? cartData.items.filter(item => selectedIds.includes(item.cartItemId))
            : cartData.items;

        if (checkoutItems.length === 0) {
            window.location.assign('/cart.html');
            return;
        }

        walletBalance = parseFloat(profileData.user.wallet_balance) || 0;
        document.getElementById('wallet-balance').textContent = `$${walletBalance.toFixed(2)}`;

        renderStallLocations();
        renderOrderItems();

        // Auto-apply promo code carried over from cart.html
        const savedPromo = sessionStorage.getItem('appliedPromoCode');
        if (savedPromo) {
            document.getElementById('voucher-input').value = savedPromo;
            applyVoucher();
        } else {
            updateTotals();
        }
    } catch (error) {
        console.error('Error loading checkout:', error);
    }
}

function renderStallLocations() {
    const uniqueStalls = [...new Set(checkoutItems.map(item => item.stallInfo))];
    document.getElementById('stall-locations').innerHTML = uniqueStalls
        .map(loc => `<div>${loc}</div>`)
        .join('');
}

function renderOrderItems() {
    const container = document.getElementById('order-items-list');
    subtotal = 0;

    // Group items by stall location
    const groupedByStall = {};
    checkoutItems.forEach(item => {
        subtotal += item.subTotal;
        if (!groupedByStall[item.stallInfo]) {
            groupedByStall[item.stallInfo] = [];
        }
        groupedByStall[item.stallInfo].push(item);
    });

    container.innerHTML = Object.entries(groupedByStall).map(([stallInfo, items]) => {
        const itemsHtml = items.map(item => {
            const descHtml = item.foodDescription
                ? `<div class="item-desc">${item.foodDescription}</div>`
                : '';
            const remarksHtml = item.remarks
                ? `<div class="item-remarks"><i class="fa-regular fa-comment-dots"></i> ${item.remarks}</div>`
                : `<div class="item-remarks empty">No special instructions</div>`;

            return `
                <div class="order-item-row">
                    <div class="item-left">
                        <img
                            src="${item.foodImage}"
                            alt="${item.foodName}"
                            class="item-thumb"
                            onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=150&q=80';"
                        >
                        <div class="item-details">
                            <div>
                                <span class="item-name">${item.foodName}</span>
                                <span class="item-qty">x${item.quantity}</span>
                            </div>
                            ${descHtml}
                            ${remarksHtml}
                        </div>
                    </div>
                    <div class="item-price">$${item.subTotal.toFixed(2)}</div>
                </div>
            `;
        }).join('');

        return `
            <div class="stall-group">
                <div class="stall-group-header">
                    <i class="fa-solid fa-store"></i> Collect at: ${stallInfo}
                </div>
                ${itemsHtml}
            </div>
        `;
    }).join('');
}

function applyVoucher() {
    const input = document.getElementById('voucher-input');
    const msgEl = document.getElementById('voucher-msg');
    const code = input.value.trim().toUpperCase();

    if (!code) {
        appliedVoucher = 'NONE';
        msgEl.hidden = true;
    } else if (code === 'FAS20') {
        appliedVoucher = 'FAS20';
        msgEl.textContent = 'FAS Student 20% discount applied!';
        msgEl.className = 'voucher-msg success';
        msgEl.hidden = false;
    } else {
        appliedVoucher = 'NONE';
        msgEl.textContent = 'Invalid voucher code.';
        msgEl.className = 'voucher-msg error';
        msgEl.hidden = false;
    }

    updateTotals();
}

function updateTotals() {
    const discountRate = appliedVoucher === 'FAS20' ? 0.20 : 0;
    const discount = subtotal * discountRate;
    const finalTotal = subtotal - discount;

    document.getElementById('subtotal-amount').textContent = `$${subtotal.toFixed(2)}`;

    const discountRow = document.getElementById('discount-row');
    if (discount > 0) {
        discountRow.hidden = false;
        document.getElementById('discount-amount').textContent = `-$${discount.toFixed(2)}`;
    } else {
        discountRow.hidden = true;
    }

    document.getElementById('final-total').textContent = `$${finalTotal.toFixed(2)}`;

    const walletStatus = document.getElementById('wallet-status');
    const placeOrderBtn = document.getElementById('place-order-btn');

    if (walletBalance < finalTotal) {
        walletStatus.innerHTML = `<span style="color:#d32f2f;">Insufficient balance. <a href="/budget.html">Top up wallet</a></span>`;
        placeOrderBtn.disabled = true;
    } else {
        walletStatus.textContent = `Remaining balance after order: $${(walletBalance - finalTotal).toFixed(2)}`;
        placeOrderBtn.disabled = false;
    }
}

async function placeOrder() {
    const btn = document.getElementById('place-order-btn');
    const errorEl = document.getElementById('checkout-error');
    errorEl.hidden = true;
    btn.disabled = true;
    btn.textContent = 'Placing Order...';

    try {
        const response = await fetch('/api/cart/checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                cartItemIds: checkoutItems.map(i => i.cartItemId),
                voucherCode: appliedVoucher,
                pickupTime: document.getElementById('pickup-time-select').value
            })
        });

        if (response.status === 401) {
            window.location.assign('/login.html');
            return;
        }

        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.error || 'Checkout failed.');
        }

        sessionStorage.removeItem('checkoutItemIds');
        sessionStorage.removeItem('appliedPromoCode');

        // Go straight to the new order's summary page
        setTimeout(() => {
            window.location.assign(`/orderSummary.html?orderId=${result.orderId}`);
        }, 3000);
        
    } catch (error) {
        errorEl.textContent = error.message;
        errorEl.hidden = false;
        btn.disabled = false;
        btn.textContent = 'Place Order';
    }
}