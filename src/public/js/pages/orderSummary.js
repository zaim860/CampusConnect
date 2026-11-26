document.addEventListener("DOMContentLoaded", () => {

    const ORDER_API_URL = '/api/orderSummary';

    // Same fallback image as foodMenus.js
    const DEFAULT_FOOD_IMAGE = 'images/default-food.jpg';


    // =====================================
    // Settings for each status
    // (matches the CHECK on sale_order.status)
    // =====================================

    const STATUS_CONFIG = {

        PREPARING: {
            className: 'preparing',
            icon: 'fa-fire-burner',
            badge: 'Preparing',
            title: 'Your order is being prepared',
            message: 'The stall has received your order and is preparing it now.',
            steps: times => [
                { label: 'Order Placed', icon: 'fa-check', state: 'done', time: times.placed },
                { label: 'Preparing', icon: 'fa-fire-burner', state: 'current', time: 'In progress' },
                { label: 'Completed', icon: 'fa-bag-shopping', state: '', time: '' }
            ],
            actions: [
                { type: 'cancel' },
                { type: 'complete' },
                { label: 'Order More Food', icon: 'fa-utensils', href: 'foodStalls.html', style: 'btn-primary' }
            ]
        },

        COMPLETED: {
            className: 'completed',
            icon: 'fa-circle-check',
            badge: 'Completed',
            title: 'Order completed',
            message: 'Your order has been completed. Enjoy your meal!',
            steps: times => [
                { label: 'Order Placed', icon: 'fa-check', state: 'done', time: times.placed },
                { label: 'Preparing', icon: 'fa-check', state: 'done', time: '' },
                { label: 'Completed', icon: 'fa-check', state: 'done', time: '' }
            ],
            actions: [
                { label: 'Back to My Purchases', icon: 'fa-arrow-left', href: 'profile.html', style: 'btn-outline' },
                { type: 'refund' },
                { label: 'Order Again', icon: 'fa-rotate-right', href: 'foodStalls.html', style: 'btn-primary' }
            ]
        },

        CANCELLED: {
            className: 'cancelled',
            icon: 'fa-circle-xmark',
            badge: 'Cancelled',
            title: 'Order cancelled',
            message: 'This order was cancelled and will not be prepared.',
            steps: times => [
                { label: 'Order Placed', icon: 'fa-check', state: 'done', time: times.placed },
                { label: 'Cancelled', icon: 'fa-xmark', state: 'cancelled', time: times.refunded }
            ],
            actions: [
                { label: 'Back to My Purchases', icon: 'fa-arrow-left', href: 'profile.html', style: 'btn-outline' },
                { label: 'Order Again', icon: 'fa-rotate-right', href: 'foodStalls.html', style: 'btn-primary' }
            ]
        },

        REFUND: {
            className: 'refund',
            icon: 'fa-clock',
            badge: 'Refund Pending',
            title: 'Refund pending approval',
            message: 'Your refund request has been submitted and is awaiting staff review.',
            steps: times => [
                { label: 'Order Placed', icon: 'fa-check', state: 'done', time: times.placed },
                { label: 'Completed', icon: 'fa-check', state: 'done', time: '' },
                { label: 'Refund Pending', icon: 'fa-clock', state: 'current', time: 'Pending approval' }
            ],
            actions: [
                { label: 'Back to My Purchases', icon: 'fa-arrow-left', href: 'profile.html', style: 'btn-outline' }
            ]
        }

    };


    // =====================================
    // Page elements
    // =====================================

    const pageMessage = document.getElementById("pageMessage");
    const orderDetails = document.getElementById("orderDetails");

    const statusIcon = document.getElementById("statusIcon");
    const statusTitle = document.getElementById("statusTitle");
    const statusMessage = document.getElementById("statusMessage");
    const orderStatus = document.getElementById("orderStatus");

    const orderIdText = document.getElementById("orderId");
    const orderDateText = document.getElementById("orderDate");
    const collectionPoint = document.getElementById("collectionPoint");

    const progressTracker = document.getElementById("progressTracker");

    const itemCount = document.getElementById("itemCount");
    const orderItems = document.getElementById("orderItems");

    const subtotalLabel = document.getElementById("subtotalLabel");
    const subtotalAmount = document.getElementById("subtotalAmount");
    const totalAmount = document.getElementById("totalAmount");
    const paymentInfo = document.getElementById("paymentInfo");

    const summaryActions = document.getElementById("summaryActions");

    // Read the order ID from the URL, e.g. orderSummary.html?orderId=1
    const orderId = new URLSearchParams(window.location.search).get("orderId");


    // =====================================
    // Helpers
    // =====================================

    // Stops food names, remarks etc. from being read as HTML
    function escapeHtml(text) {

        return String(text ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[char]));

    }

    function formatPrice(price) {

        return '$' + Number(price).toFixed(2);

    }

    function formatDateTime(value) {

        return new Date(value).toLocaleString('en-SG', {
            day: 'numeric', month: 'short', year: 'numeric',
            hour: 'numeric', minute: '2-digit'
        });

    }

    function formatTime(value) {

        return new Date(value).toLocaleTimeString('en-SG', {
            hour: 'numeric', minute: '2-digit'
        });

    }

    function showPageMessage(icon, title, text) {

        pageMessage.innerHTML = `
            <i class="fa-solid ${icon}"></i>
            <h3>${escapeHtml(title)}</h3>
            <p>${escapeHtml(text)}</p>
        `;

        pageMessage.hidden = false;
        orderDetails.hidden = true;

    }


    // =====================================
    // Render status header
    // =====================================

    function renderStatus(config) {

        statusIcon.className = `status-icon ${config.className}`;
        statusIcon.innerHTML = `<i class="fa-solid ${config.icon}"></i>`;

        statusTitle.textContent = config.title;
        statusMessage.textContent = config.message;

        orderStatus.className = `status-badge ${config.className}`;
        orderStatus.innerHTML = `<i class="fa-solid fa-circle" style="font-size: 8px;"></i> ${config.badge}`;

    }

    function renderMeta(order, summary) {

        orderIdText.textContent = '#' + order.orderId;
        orderDateText.textContent = formatDateTime(order.orderDate);
        collectionPoint.textContent = summary.collectionPoints.join(', ') || '-';

    }


    // =====================================
    // Render progress tracker
    // =====================================

    function renderProgress(steps, config) {

        const stepCount = steps.length;

        // The line runs from the centre of the first circle to the centre of the last
        const inset = 50 / stepCount;
        const lineLength = 100 - inset * 2;

        // Fill the line up to the last step that has been reached
        let lastReached = 0;

        steps.forEach((step, index) => {
            if (step.state) lastReached = index;
        });

        const fillWidth = stepCount > 1 ? (lastReached / (stepCount - 1)) * lineLength : 0;
        const fillClass = config.className === 'cancelled' ? 'progress-fill cancelled' : 'progress-fill';

        let html = `
            <div class="progress-line" style="left: ${inset}%; right: ${inset}%;"></div>
            <div class="${fillClass}" style="left: ${inset}%; width: ${fillWidth}%;"></div>
        `;

        steps.forEach(step => {

            html += `
                <div class="progress-step ${step.state}">
                    <div class="step-circle"><i class="fa-solid ${step.icon}"></i></div>
                    <div class="step-label">${step.label}</div>
                    <div class="step-time">${step.time || '&nbsp;'}</div>
                </div>
            `;

        });

        progressTracker.innerHTML = html;

    }


    // =====================================
    // Render order items
    // =====================================

    function renderItems(items) {

        itemCount.textContent = items.length;

        if (items.length === 0) {
            orderItems.innerHTML = '<p class="empty-text">No items found in this order.</p>';
            return;
        }

        orderItems.innerHTML = '';

        items.forEach(item => {

            // e.g. "Ah Seng Chicken Rice • FC1" (repeats removed)
            const stallParts = [...new Set([item.stallName, item.stallLocation, item.foodCourtName])]
                .filter(part => part)
                .map(part => escapeHtml(part))
                .join(' • ');

            // Only show the remarks box if the user typed something at checkout
            const remarksHtml = item.remarks
                ? `
                    <div class="item-remarks">
                        <i class="fa-regular fa-comment-dots"></i>
                        <span>${escapeHtml(item.remarks)}</span>
                    </div>
                `
                : '';

            orderItems.innerHTML += `
                <div class="order-item">

                    <img
                        src="${escapeHtml(item.foodImage || DEFAULT_FOOD_IMAGE)}"
                        alt="${escapeHtml(item.foodName)}"
                        onerror="this.onerror=null; this.src='${DEFAULT_FOOD_IMAGE}';"
                    >

                    <div class="item-info">

                        <h4>${escapeHtml(item.foodName)}</h4>

                        <div class="item-stall">
                            <i class="fa-solid fa-store"></i> ${stallParts}
                        </div>

                        ${remarksHtml}

                    </div>

                    <div class="item-price">
                        <div class="item-qty">${item.quantity} × ${formatPrice(item.unitPrice)}</div>
                        <div class="item-subtotal">${formatPrice(item.subTotal)}</div>
                    </div>

                </div>
            `;

        });

    }


    // =====================================
    // Render payment summary
    // =====================================

    function renderPayment(order, summary, payment) {

        const qty = summary.totalQuantity;

        subtotalLabel.textContent = `Subtotal (${qty} ${qty === 1 ? 'item' : 'items'})`;
        subtotalAmount.textContent = formatPrice(summary.subtotalAmount);

        totalAmount.textContent = formatPrice(order.totalAmount);

        // Only show payment / refund lines if the transaction table has them
        let html = '';

        if (payment.paidAmount !== null) {

            html += `
                <div class="payment-line">
                    <i class="fa-solid fa-wallet"></i>
                    Paid ${formatPrice(payment.paidAmount)} from wallet on ${formatDateTime(payment.paidDate)}
                </div>
            `;

        }

        if (payment.refundAmount !== null) {

            html += `
                <div class="payment-line refund">
                    <i class="fa-solid fa-rotate-left"></i>
                    Refunded ${formatPrice(payment.refundAmount)} to wallet on ${formatDateTime(payment.refundDate)}
                </div>
            `;

        }

        paymentInfo.innerHTML = html;
        paymentInfo.hidden = html === '';

    }


    // =====================================
    // Render action buttons
    // =====================================

    function renderActions(config) {

        summaryActions.innerHTML = '';

        config.actions.forEach(action => {

            // Cancel button
            if (action.type === 'cancel') {

                const cancelBtn = document.createElement('button');

                cancelBtn.className = 'btn btn-outline-danger';
                cancelBtn.innerHTML = '<i class="fa-solid fa-xmark"></i> Cancel Order';

                cancelBtn.addEventListener('click', () => {
                    cancelOrder(cancelBtn);
                });

                summaryActions.appendChild(cancelBtn);
                return;

            }

            if (action.type === 'complete') {
                const completeBtn = document.createElement('button');
                completeBtn.className = 'btn btn-primary';
                completeBtn.style.background = '#15803D';
                completeBtn.innerHTML = '<i class="fa-solid fa-check"></i> Confirm Collection';
                completeBtn.addEventListener('click', () => confirmCollection(completeBtn));
                summaryActions.appendChild(completeBtn);
                return;
            }

            if (action.type === 'refund') {
                const refundBtn = document.createElement('button');
                refundBtn.className = 'btn btn-outline-danger';
                refundBtn.innerHTML = '<i class="fa-solid fa-money-bill-transfer"></i> Request Refund';
                refundBtn.addEventListener('click', openRefundModal);
                summaryActions.appendChild(refundBtn);
                return;
            }

            // Link buttons
            const link = document.createElement('a');

            link.className = `btn ${action.style}`;
            link.href = action.href;
            link.innerHTML = `<i class="fa-solid ${action.icon}"></i> ${action.label}`;

            summaryActions.appendChild(link);

        });

    }


    // =====================================
    // Cancel order (refunds the wallet)
    // =====================================

    async function cancelOrder(button) {

        if (!confirm('Cancel this order? The amount paid will be refunded to your wallet. This cannot be undone.')) return;

        const originalHtml = button.innerHTML;

        button.disabled = true;
        button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Cancelling...';

        try {

            const response = await fetch(`${ORDER_API_URL}/${encodeURIComponent(orderId)}/cancel`, {
                method: 'PUT'
            });

            if (response.status === 401) {
                window.location.assign('/login.html');
                return;
            }

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.error || 'Failed to cancel order.');
            }

            // e.g. "Order cancelled. $7.20 has been refunded to your wallet."
            alert(data.message);

            // Reload so the page switches to the Cancelled view
            await loadOrder();

        } catch (error) {

            console.error('Error cancelling order:', error);

            alert(error.message);

            button.disabled = false;
            button.innerHTML = originalHtml;

        }

    }

    async function confirmCollection(button) {
        if (!confirm('Confirm that you have collected this order?')) return;
        const originalHtml = button.innerHTML;
        button.disabled = true;
        button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Updating...';

        try {
            const response = await fetch(`${ORDER_API_URL}/${encodeURIComponent(orderId)}/complete`, {
                method: 'PUT'
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || 'Failed to confirm collection.');
            await loadOrder();
        } catch (error) {
            alert(error.message);
            button.disabled = false;
            button.innerHTML = originalHtml;
        }
    }

    function openRefundModal() {
        let modal = document.getElementById('refundModalOverlay');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'refundModalOverlay';
            modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,31,51,0.6);display:flex;justify-content:center;align-items:center;z-index:2000;padding:20px;';
            modal.innerHTML = `
                <div style="background:#fff;border-radius:16px;max-width:460px;width:100%;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,0.25);">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
                        <h3 style="margin:0;color:#16324F;">Request Refund</h3>
                        <button type="button" id="closeRefundModal" style="border:none;background:none;font-size:20px;cursor:pointer;color:#64748B;">&times;</button>
                    </div>
                    <form id="refundForm">
                        <label style="display:block;font-size:13px;font-weight:600;color:#334155;margin-bottom:6px;">Reason / Remark *</label>
                        <textarea id="refundRemarkInput" rows="3" required placeholder="Explain the issue with your order..."
                            style="width:100%;padding:10px;border:1px solid #CBD5E1;border-radius:8px;font-family:inherit;margin-bottom:14px;"></textarea>

                        <label style="display:block;font-size:13px;font-weight:600;color:#334155;margin-bottom:6px;">Upload Photo (Optional)</label>
                        <input type="file" id="refundPhotoInput" accept="image/*" style="margin-bottom:12px;font-size:13px;">
                        <img id="refundPhotoPreview" style="display:none;max-width:100%;max-height:160px;border-radius:8px;margin-bottom:14px;object-fit:cover;">

                        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">
                            <button type="button" id="cancelRefundModal" style="padding:9px 16px;border-radius:8px;border:1px solid #CBD5E1;background:#fff;cursor:pointer;">Cancel</button>
                            <button type="submit" id="submitRefundBtn" style="padding:9px 16px;border-radius:8px;border:none;background:#DC2626;color:#fff;font-weight:600;cursor:pointer;">Submit Refund</button>
                        </div>
                    </form>
                </div>
            `;
            document.body.appendChild(modal);

            let photoBase64 = null;
            const photoInput = document.getElementById('refundPhotoInput');
            const photoPreview = document.getElementById('refundPhotoPreview');

            photoInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (!file) {
                    photoBase64 = null;
                    photoPreview.style.display = 'none';
                    return;
                }
                const reader = new FileReader();
                reader.onload = (ev) => {
                    photoBase64 = ev.target.result;
                    photoPreview.src = photoBase64;
                    photoPreview.style.display = 'block';
                };
                reader.readAsDataURL(file);
            });

            const close = () => { modal.style.display = 'none'; };
            document.getElementById('closeRefundModal').addEventListener('click', close);
            document.getElementById('cancelRefundModal').addEventListener('click', close);

            document.getElementById('refundForm').addEventListener('submit', async (e) => {
                e.preventDefault();
                const remark = document.getElementById('refundRemarkInput').value.trim();
                const submitBtn = document.getElementById('submitRefundBtn');
                submitBtn.disabled = true;
                submitBtn.textContent = 'Submitting...';

                try {
                    const res = await fetch(`${ORDER_API_URL}/${encodeURIComponent(orderId)}/refund`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ remark, photoBase64 })
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) throw new Error(data.error || 'Failed to submit refund request.');
                    close();
                    await loadOrder();
                } catch (err) {
                    alert(err.message);
                } finally {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Submit Refund';
                }
            });
        }

        modal.style.display = 'flex';
    }


    // =====================================
    // Load the order
    // =====================================

    async function loadOrder() {

        if (!orderId) {

            showPageMessage('fa-receipt', 'No order selected', 'Please go back and choose an order from My Purchases.');
            return;

        }

        try {

            const response = await fetch(`${ORDER_API_URL}/${encodeURIComponent(orderId)}`, { cache: 'no-store' });

            if (response.status === 401) {
                window.location.assign('/login.html');
                return;
            }

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.error || 'Failed to load order.');
            }

            const order = data.order;
            const items = data.items;
            const summary = data.summary;
            const payment = data.payment;

            const config = STATUS_CONFIG[order.status];

            if (!config) {
                throw new Error(`Unknown order status: ${order.status}`);
            }

            // Times shown under the progress steps (all from the database)
            const times = {
                placed: formatTime(order.orderDate),
                refunded: payment.refundDate ? formatTime(payment.refundDate) : ''
            };

            document.title = `CampusConnect | Order #${order.orderId}`;

            // Display everything
            renderStatus(config);
            renderMeta(order, summary);
            renderProgress(config.steps(times), config);
            renderItems(items);
            renderPayment(order, summary, payment);
            renderActions(config);

            pageMessage.hidden = true;
            orderDetails.hidden = false;

        } catch (error) {

            console.error('Error loading order:', error);

            showPageMessage('fa-triangle-exclamation', 'Unable to load order', error.message);

        }

    }

    loadOrder();

});