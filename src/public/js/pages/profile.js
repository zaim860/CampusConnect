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
        profileUpload.addEventListener('change', function(event) {
            const file = event.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            
            reader.onload = async function(e) {
                const base64String = e.target.result;
                profileImagePreview.src = base64String;

                try {
                    const uploadRes = await fetch('/api/profile/upload', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ imageBase64: base64String })
                    });
                    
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
        const response = await fetch('/api/profile/data');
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
    orderContent.innerHTML = `<p style="padding: 20px; color: var(--primary-blue);">Loading orders...</p>`; // Loading state

    const statusMap = {
        preparing: 'PREPARING',
        completed: 'COMPLETED', 
        cancelled: 'CANCELLED',
        refund: 'REFUND' 
    };

    const dbStatus = statusMap[tabStatus];

    try {
        // Make the GET request to the backend with the status
        const response = await fetch(`/api/profile/orders?statuses=${dbStatus}`);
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
        let itemsHtml = order.items.map(item => `<li>${item.qty}x ${item.name} ($${item.price})</li>`).join('');
        
        html += `
            <div style="background: white; padding: 15px; border-radius: 8px; margin-bottom: 15px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
                <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #eee; padding-bottom: 10px; margin-bottom: 10px;">
                    <strong>Order #${order.order_id}</strong>
                    <strong style="color: var(--teal);">$${order.total_amount}</strong>
                </div>
                <ul style="list-style: none; color: var(--dark-grey); font-size: 14px;">
                    ${itemsHtml}
                </ul>
                <div style="margin-top: 10px; font-size: 12px; color: #888;">
                    Status: ${order.status} | Date: ${new Date(order.order_date).toLocaleDateString()}
                </div>
            </div>
        `;
    });

    orderContent.innerHTML = html;
}