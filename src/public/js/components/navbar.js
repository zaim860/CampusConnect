document.addEventListener("DOMContentLoaded", () => {
    
    // Check the current URL path to set the active button
    const path = window.location.pathname;

    const sidebarHtml = `
        <aside class="sidebar" id="sidebar">
            <div class="sidebar-header">
                <h2>Campus Connect</h2>
            </div>

            <a class="nav-btn ${path === '/' || path.includes('/home') ? 'active' : ''}" href="/">
                <i class="fa-solid fa-house"></i> <span>Home</span>
            </a>

            <a class="nav-btn ${path.includes('/stalls') ? 'active' : ''}" href="/foodStalls.html">
                <i class="fa-solid fa-store"></i> <span>Food Stalls</span>
            </a>

            <a class="nav-btn ${path.includes('/budget') || path.includes('/expenses') || path.includes('/topup') || path.includes('/withdraw') ? 'active' : ''}" href="/budget.html">
                <i class="fa-solid fa-chart-pie"></i> <span>Budget Tracker</span>
            </a>

            <a class="nav-btn ${path.includes('/profile') ? 'active' : ''}" href="/profile.html">
                <i class="fa-solid fa-user"></i> <span>Profile</span>
            </a>

            <div style="margin-top: auto;">
                <a class="nav-btn" href="#" onclick="logout(event)">
                    <i class="fa-solid fa-right-from-bracket"></i> <span>Logout</span>
                </a>
            </div>
        </aside>
    `;

    // Inject into the HTML container
    const container = document.getElementById("sidebar-container");
    if (container) {
        container.innerHTML = sidebarHtml;
    }
});

// --- GLOBAL SIDEBAR FUNCTIONS ---
window.toggleSidebar = function() {
    const sidebar = document.getElementById("sidebar");
    if (sidebar) {
        sidebar.classList.toggle("collapsed");
    }
}

window.logout = function(event) {
    if (event) event.preventDefault();
    fetch('/auth/logout', { method: 'POST' }).finally(() => {
        localStorage.removeItem('member_id');
        sessionStorage.removeItem('member_id');
        window.location.href = '/login.html';
    });
}