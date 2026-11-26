document.addEventListener("DOMContentLoaded", () => {
    // 1. Initialize Page
    loadUserProfile();
    loadOrders('preparing'); // Default tab

    // 2. Tab Clicking Logic
    const orderTabs = document.querySelectorAll(".order-tab");
    orderTabs.forEach(tab => {
        tab.addEventListener("click", () => {
            // UI Updates
            orderTabs.forEach(btn => btn.classList.remove("active"));
            tab.classList.add("active");

            // Database Fetch
            loadOrders(tab.dataset.status);
        });
    });

    // 3. Permanent Profile Picture Upload
    const profileUpload = document.getElementById('profileUpload');
    const profileImagePreview = document.getElementById('profileImagePreview');

    if (profileUpload && profileImagePreview) {
        profileUpload.addEventListener('change', function (event) {
            const file = event.target.files[0];
            if (!file) return;

            const reader = new FileReader();

            reader.onload = async function (e) {
                const base64String = e.target.result;
                profileImagePreview.src = base64String;

                try {
                    const uploadRes = await fetch('/api/profile/upload', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ imageBase64: base64String })
                    });

                    if (uploadRes.status === 401) {
                        window.location.assign('/login.html');
                        return;
                    }

                    const uploadData = await uploadRes.json();
                    if (!uploadData.success) alert("Backend Error: " + uploadData.error);
                } catch (err) {
                    console.error("Upload failed", err);
                    alert("Network error saving profile picture.");
                }
            };

            reader.readAsDataURL(file);
        });
    }
});

// FETCH USER INFO
async function loadUserProfile() {
    try {
        const response = await fetch('/api/profile/data', { cache: 'no-store' });

        if (response.status === 401) {
            window.location.assign('/login.html');
            return;
        }
        if (!response.ok) throw new Error('Failed to fetch profile data');

        const data = await response.json();

        document.getElementById('userName').textContent = data.user.username;
        document.getElementById('userEmail').textContent = data.user.email;
        document.getElementById('walletBalance').textContent = `$${data.user.wallet_balance}`;

        const avatarUrl = data.user.profile_picture
            ? data.user.profile_picture
            : `https://ui-avatars.com/api/?name=${data.user.username}&background=16324F&color=fff&size=128`;
        document.getElementById('profileImagePreview').src = avatarUrl;
    } catch (error) {
        console.error("Error loading profile:", error);
        document.getElementById('userName').textContent = "Error loading user";
    }
}

// FETCH ORDERS DYNAMICALLY
async function loadOrders(tabStatus) {
    const orderContent = document.getElementById("orderContent");
    orderContent.innerHTML = `<p style="padding: 20px; color: var(--primary-blue);">Loading orders...</p>`;

    const statusMap = {
        preparing: 'PREPARING',
        completed: 'COMPLETED',
        cancelled: 'CANCELLED',
        refund: 'REFUND'
    };

    const dbStatus = statusMap[tabStatus];

    try {
        const response = await fetch(`/api/profile/orders?statuses=${dbStatus}`, { cache: 'no-store' });

        if (response.status === 401) {
            window.location.assign('/login.html');
            return;
        }
        if (!response.ok) throw new Error('Failed to fetch orders');

        const data = await response.json();
        renderOrdersHTML(tabStatus, data.orders || []);
    } catch (error) {
        console.error("Failed to fetch orders:", error);
        orderContent.innerHTML = `<p style="padding: 20px; color: red;">Failed to load orders.</p>`;
    }
}

// RENDER HTML
function renderOrdersHTML(tabStatus, filteredOrders) {
    const orderContent = document.getElementById("orderContent");

    if (filteredOrders.length === 0) {
        orderContent.innerHTML = `
            <h3 style="text-transform: capitalize;">${tabStatus} Orders</h3>
            <p>No orders found in this category.</p>
        `;
        return;
    }

    let html = `<h3 style="text-transform: capitalize;">${tabStatus} Orders</h3>`;
    filteredOrders.forEach(order => {
        // Extract pickup time saved in transaction description (e.g. "Pickup: ASAP")
        const pickupMatch = order.transaction_desc?.match(/Pickup:\s*([^,)]+)/);
        const pickupTime = pickupMatch ? pickupMatch[1].trim() : 'ASAP';

        const itemsHtml = order.items.map(item => `
            <li style="margin-bottom: 10px;">
                <div>
                    <strong>${item.qty}x ${item.name}</strong> ($${parseFloat(item.price).toFixed(2)})
                    <span style="color: #666; font-size: 12px; margin-left: 6px;">
                        — ${item.stall} • ${item.food_court}
                    </span>
                </div>
                ${item.remarks
                    ? `<div style="font-size: 12px; color: #16324F; background: #eef4fa; display: inline-block; padding: 2px 8px; border-radius: 4px; margin-top: 4px;">
                           Note: ${item.remarks}
                       </div>`
                    : ''}
            </li>
        `).join('');

        const displayStatus = order.status === 'REFUND' ? 'REFUND PENDING' : order.status;

        const refundHtml = order.status === 'REFUND' && (order.refund_remark || order.refund_photo) ? `
            <div style="margin-top: 12px; padding: 10px 12px; background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 6px; font-size: 13px; color: #92400E;">
                <div><strong>Refund Pending — Remark:</strong> ${order.refund_remark || 'No remark provided'}</div>
                ${order.refund_photo
                    ? `<img src="${order.refund_photo}" alt="Refund proof" style="margin-top: 8px; max-width: 160px; max-height: 120px; border-radius: 6px; object-fit: cover; border: 1px solid #FDE68A;">`
                    : ''}
            </div>
        ` : '';

        html += `
            <div onclick="window.location.href='/orderSummary.html?orderId=${order.order_id}'"
                 style="background: white; padding: 15px; border-radius: 8px; margin-bottom: 15px; box-shadow: 0 2px 4px rgba(0,0,0,0.05); cursor: pointer; transition: 0.2s;"
                 onmouseover="this.style.boxShadow='0 4px 12px rgba(22,50,79,0.12)'"
                 onmouseout="this.style.boxShadow='0 2px 4px rgba(0,0,0,0.05)'">
                <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #eee; padding-bottom: 10px; margin-bottom: 10px;">
                    <strong>Order #${order.order_id}</strong>
                    <strong style="color: var(--teal);">$${parseFloat(order.total_amount).toFixed(2)}</strong>
                </div>
                <ul style="list-style: none; padding: 0; color: var(--dark-grey); font-size: 14px;">
                    ${itemsHtml}
                </ul>
                ${refundHtml}
                <div style="margin-top: 10px; font-size: 12px; color: #888; display: flex; justify-content: space-between;">
                    <span>Status: <strong>${displayStatus}</strong> | Pickup: <strong>${pickupTime}</strong> | Date: ${new Date(order.order_date).toLocaleDateString()}</span>
                    <span style="color: #2563EB; font-weight: 600;">View Summary →</span>
                </div>
            </div>
        `;
    });

    orderContent.innerHTML = html;
}