let newlyAddedIds = []; // Tracks items that were just added so they auto-select
let appliedPromoCode = null;
const VALID_PROMO_CODE = 'FAS20';
const PROMO_DISCOUNT_RATE = 0.20;

document.addEventListener('DOMContentLoaded', () => {
    fetchCartData();
    document.getElementById('select-all').addEventListener('change', function() {
        document.querySelectorAll('.item-checkbox').forEach(box => box.checked = this.checked);
        updateDynamicSummary();
    });

    const promoInput = document.getElementById('promo-input');
    if (promoInput) {
        promoInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                applyPromoCode();
            }
        });
    }
});

function applyPromoCode() {
    const input = document.getElementById('promo-input');
    const messageEl = document.getElementById('promo-message');
    const code = input.value.trim().toUpperCase();

    if (!code) {
        appliedPromoCode = null;
        messageEl.textContent = '';
        updateDynamicSummary();
        return;
    }

    if (code === VALID_PROMO_CODE) {
        appliedPromoCode = VALID_PROMO_CODE;
        messageEl.style.color = '#15803D';
        messageEl.textContent = 'FAS20 applied! 20% discount active.';
    } else {
        appliedPromoCode = null;
        messageEl.style.color = '#DC2626';
        messageEl.textContent = 'Invalid promo code.';
    }

    updateDynamicSummary();
}

async function fetchCartData() {
    try {
        const response = await fetch('/api/cart/data', { cache: 'no-store' });
        if (response.status === 401) {
            window.location.assign('/login.html');
            return;
        }
        const data = await response.json();
        if (response.ok) {
            renderCartTable(data.items);
            renderSuggestions(data.suggestions);
            updateDynamicSummary();
        }
    } catch (error) { console.error("Error:", error); }
}

// 2. Added padding-right to the subtotal <td> to fix the spacing
function renderCartTable(items) {
    const tbody = document.getElementById('cart-table-body');
    const existing = document.querySelectorAll('.item-checkbox');
    let selectedIds = existing.length > 0 ? Array.from(existing).filter(cb => cb.checked).map(cb => cb.value) : null;
    tbody.innerHTML = ''; 

    items.forEach(item => {
        const itemIdStr = item.cartItemId.toString();
        
        let isChecked = '';
        if (selectedIds === null) {
            isChecked = 'checked';
        } else if (selectedIds.includes(itemIdStr) || newlyAddedIds.includes(itemIdStr)) {
            isChecked = 'checked';
        }

        const row = document.createElement('tr');
        row.innerHTML = `
            <td style="padding-top: 25px;">
                <input class="item-checkbox" type="checkbox" value="${item.cartItemId}" data-qty="${item.quantity}" data-subtotal="${item.subTotal}" ${isChecked}>
            </td>
            <td>
                <div class="food-cell">
                    <img src="${item.foodImage}" class="food-thumb" alt="${item.foodName}" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=150&q=80';">
                    <div style="flex: 1;">
                        <div style="font-weight: bold; font-size: 16px; color: var(--deep-navy);">${item.foodName}</div>
                        <div class="stall-info"><i class="fa-solid fa-store" style="margin-right: 5px;"></i>${item.stallInfo}</div>
                        <input type="text" class="remarks-input" placeholder="Add special instructions (e.g., no chili)" value="${item.remarks}" onchange="saveRemarks(${item.cartItemId}, this.value)">
                    </div>
                </div>
            </td>
            <td style="text-align: center; padding-top: 25px; color: var(--teal); font-weight: bold; font-size: 15px;">
                $${item.unitPrice.toFixed(2)}
            </td>
            <td style="text-align: center; padding-top: 25px;">
                <input type="number" id="qty-${item.cartItemId}" class="qty-input" value="${item.quantity}" min="1" onchange="updateItem(${item.cartItemId})">
            </td>
            <td style="text-align: right; padding-top: 25px; font-weight: bold; font-size: 16px; color: var(--deep-navy); padding-right: 20px;">
                $${item.subTotal.toFixed(2)}
            </td>
            <td style="text-align: center; padding-top: 25px;">
                <button class="action-icon" onclick="deleteItem(${item.cartItemId})" title="Remove"><i class="fa-solid fa-trash-can"></i></button>
            </td>
        `;
        tbody.appendChild(row);
    });

    newlyAddedIds = [];

    const allChecked = document.querySelectorAll('.item-checkbox:checked').length === items.length && items.length > 0;
    document.getElementById('select-all').checked = allChecked;

    document.querySelectorAll('.item-checkbox').forEach(box => {
        box.addEventListener('change', updateDynamicSummary);
    });
}

function renderSuggestions(snacks) {
    const container = document.getElementById('suggestions-container');
    container.innerHTML = '';
    snacks.forEach(snack => {
        container.innerHTML += `
            <div class="suggest-card">
                <img src="${snack.food_image || 'https://images.unsplash.com/photo-1599490659213-e2b9527bd087?w=200'}" alt="${snack.food_name}">
                <div style="font-size: 13px; font-weight: bold; color: var(--deep-navy);">${snack.food_name}</div>
                <div style="font-size: 11px; color: #888;">${snack.stall_name}</div>
                <div style="color: var(--teal); font-weight: bold; margin-top: 5px;">$${parseFloat(snack.price).toFixed(2)}</div>
                <button class="add-btn" onclick="addToCart(${snack.food_id})"><i class="fa-solid fa-plus"></i> Add</button>
            </div>
        `;
    });
}

function updateDynamicSummary() {
    let qty = 0, subtotal = 0;
    document.querySelectorAll('.item-checkbox:checked').forEach(box => {
        qty += parseInt(box.getAttribute('data-qty'));
        subtotal += parseFloat(box.getAttribute('data-subtotal'));
    });

    const discountRow = document.getElementById('discount-row');
    const discountAmountEl = document.getElementById('discount-amount');

    let discount = 0;
    if (appliedPromoCode === VALID_PROMO_CODE && subtotal > 0) {
        discount = subtotal * PROMO_DISCOUNT_RATE;
        if (discountRow) discountRow.style.display = 'flex';
        if (discountAmountEl) discountAmountEl.textContent = discount.toFixed(2);
    } else {
        if (discountRow) discountRow.style.display = 'none';
    }

    const finalTotal = Math.max(0, subtotal - discount);

    document.getElementById('total-quantity').textContent = qty;
    document.getElementById('total-price').textContent = finalTotal.toFixed(2);
    
    // Sync master select-all checkbox when individuals are clicked
    const itemsExist = document.querySelectorAll('.item-checkbox').length > 0;
    const allChecked = document.querySelectorAll('.item-checkbox:checked').length === document.querySelectorAll('.item-checkbox').length;
    document.getElementById('select-all').checked = itemsExist && allChecked;
}

async function updateItem(cartItemId) {
    const qty = document.getElementById(`qty-${cartItemId}`).value;
    await fetch('/api/cart/update', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cartItemId, quantity: qty }) });
    fetchCartData();
}

async function saveRemarks(cartItemId, remarks) {
    await fetch('/api/cart/remarks', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cartItemId, remarks }) });
}

async function deleteItem(cartItemId) {
    if(!confirm("Remove item?")) return;
    await fetch('/api/cart/delete', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cartItemId }) });
    fetchCartData();
}

function proceedToCheckout() {
    const selectedIds = Array.from(document.querySelectorAll('.item-checkbox:checked'))
        .map(cb => parseInt(cb.value));

    if (selectedIds.length === 0) {
        alert("Please select at least one item to checkout.");
        return;
    }

    sessionStorage.setItem('checkoutItemIds', JSON.stringify(selectedIds));
    if (appliedPromoCode) {
        sessionStorage.setItem('appliedPromoCode', appliedPromoCode);
    } else {
        sessionStorage.removeItem('appliedPromoCode');
    }
    window.location.assign('/checkout.html');
}

async function addToCart(foodId) {
    try {
        const response = await fetch('/api/cart/add', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ foodId: foodId, quantity: 1 })
        });
        
        const result = await response.json();
        
        if (response.ok) {
            // Push the new ID into our tracker so it gets checked on render
            newlyAddedIds.push(result.cartItemId.toString());
            fetchCartData(); 
        } else {
            alert(result.error || "Failed to add item to cart.");
        }
    } catch (error) {
        console.error("Error adding item:", error);
    }
}