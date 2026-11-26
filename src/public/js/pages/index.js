document.addEventListener("DOMContentLoaded", () => {

    const searchForm = document.getElementById("searchForm");
    const searchInput = document.getElementById("searchInput");
    const walletAmount = document.getElementById("walletAmount");

    // Cached list of every stall, loaded on the first search
    let allStalls = null;


    // =========================
    // WALLET BALANCE
    // =========================

    async function loadWalletBalance() {

        try {

            const response = await fetch("/wallet/me");

            if (response.status === 401) {
                window.location.href = "/login.html";
                return;
            }

            if (!response.ok) {
                throw new Error("wallet request failed");
            }

            const wallet = await response.json();
            const balance = parseFloat(wallet.wallet_balance) || 0;

            walletAmount.textContent = `$${balance.toFixed(2)}`;

        } catch (error) {

            console.error("Error loading wallet balance:", error);
            walletAmount.textContent = "$--.--";

        }

    }

    loadWalletBalance();


    // =========================
    // SPENDING THIS WEEK
    // Uses GET /wallet/me/transactions (same as budget.js)
    // =========================

    const spentAmount = document.getElementById("spentAmount");
    const budgetAmount = document.getElementById("budgetAmount");
    const progressBar = document.getElementById("progressBar");
    const spendingNote = document.getElementById("spendingNote");
    const weekChart = document.getElementById("weekChart");

    const money = n => `$${Number(n || 0).toFixed(2)}`;

    // Weekly budget isn't built yet, so hide its UI for now.
    // When the feature exists, delete these two lines and restore the budget logic.
    budgetAmount.parentElement.style.display = "none";   // the "of $0.00" part
    progressBar.style.display = "none";                  // the progress bar

    async function loadTransactions() {

        try {

            const response = await fetch("/wallet/me/transactions");

            if (response.status === 401) {
                window.location.href = "/login.html";
                return null;
            }

            if (!response.ok) {
                throw new Error("transactions request failed");
            }

            const data = await response.json();
            return Array.isArray(data) ? data : [];

        } catch (error) {

            console.error("Error loading transactions:", error);
            return null;

        }

    }

    function renderSpending(list) {

        // Last 7 days, oldest first, today last
        const days = [];

        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setHours(0, 0, 0, 0);
            d.setDate(d.getDate() - i);
            days.push({
                date: d,
                spent: 0,
                label: d.toLocaleDateString("en-SG", { weekday: "short" })
            });
        }

        list.forEach(tx => {

            if (tx.type !== "expense") return;

            const when = new Date(tx.created_at);
            when.setHours(0, 0, 0, 0);

            const day = days.find(d => d.date.getTime() === when.getTime());
            if (day) day.spent += parseFloat(tx.amount) || 0;

        });

        const spent = days.reduce((sum, d) => sum + d.spent, 0);

        // Total + note
        spentAmount.textContent = money(spent);

        spendingNote.textContent = spent === 0
            ? "No spending yet this week."
            : `Daily average: ${money(spent / 7)}`;

        // Daily bars
        const max = Math.max(...days.map(d => d.spent), 1);

        weekChart.innerHTML = "";

        days.forEach((d, i) => {

            const col = document.createElement("div");
            col.className = "day" + (i === 6 ? " today" : "");
            col.title = `${d.label}: ${money(d.spent)}`;
            col.innerHTML = `
                <div class="day-bar" style="height:${Math.max((d.spent / max) * 100, 3)}%"></div>
                <span class="day-label">${d.label}</span>`;

            weekChart.appendChild(col);

        });

    }

    renderSpending([]);

    loadTransactions().then(list => {

        if (list === null) {
            spendingNote.textContent = "Couldn't load your spending. Please refresh.";
            return;
        }

        renderSpending(list);

    });


    // =========================
    // FEEDBACK AREA (created here, shown under the search bar)
    // =========================

    const style = document.createElement("style");
    style.textContent = `
        .search-feedback {
            max-width: 520px;
            margin-top: 10px;
            font-size: 14px;
        }
        .search-feedback .search-error {
            color: #B91C1C;
            background: #FEE2E2;
            border-radius: 8px;
            padding: 10px 14px;
        }
        .search-feedback .search-results-title {
            color: var(--dark-grey);
            margin-bottom: 8px;
        }
        .search-feedback .search-result {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 12px;
            background: var(--white);
            border: 1px solid #BFDBFE;
            border-radius: 8px;
            padding: 10px 14px;
            margin-bottom: 6px;
            color: var(--deep-navy);
            font-weight: 600;
            text-decoration: none;
        }
        .search-feedback .search-result:hover,
        .search-feedback .search-result:focus-visible {
            border-color: var(--primary-blue);
            color: var(--primary-blue);
        }
        .search-feedback .search-result small {
            font-weight: 400;
            color: var(--dark-grey);
        }
    `;
    document.head.appendChild(style);

    const feedback = document.createElement("div");
    feedback.className = "search-feedback";
    feedback.setAttribute("aria-live", "polite");
    searchForm.insertAdjacentElement("afterend", feedback);

    function clearFeedback() {
        feedback.innerHTML = "";
    }

    function showError(text) {

        feedback.innerHTML = "";

        const error = document.createElement("p");
        error.className = "search-error";
        error.setAttribute("role", "alert");
        error.textContent = text;

        feedback.appendChild(error);

    }

    function showMatches(matches) {

        feedback.innerHTML = "";

        const title = document.createElement("p");
        title.className = "search-results-title";
        title.textContent = "Which stall did you mean?";
        feedback.appendChild(title);

        matches.forEach(stall => {

            const link = document.createElement("a");
            link.className = "search-result";
            link.href = menuUrl(stall);

            const name = document.createElement("span");
            name.textContent = stall.stall_name;

            const category = document.createElement("small");
            category.textContent = stall.stall_category_name || "";

            link.appendChild(name);
            link.appendChild(category);
            feedback.appendChild(link);

        });

    }


    // =========================
    // DATA
    // =========================

    function menuUrl(stall) {
        return `/foodMenus.html?stallId=${encodeURIComponent(stall.stall_id)}`;
    }

    async function fetchJson(url) {

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`Request failed: ${url}`);
        }

        return response.json();

    }

    async function loadAllStalls() {

        if (allStalls) return allStalls;

        const foodCourts = await fetchJson("/api/foodStalls");

        const stallLists = await Promise.all(
            foodCourts.map(court => fetchJson(`/api/foodStalls/${court.food_court_id}`))
        );

        allStalls = stallLists.flat();

        return allStalls;

    }


    // =========================
    // SEARCH (existing stalls only)
    // =========================

    searchForm.addEventListener("submit", async event => {

        event.preventDefault();

        const rawTerm = searchInput.value.trim();
        const term = rawTerm.toLowerCase();

        if (term === "") {
            showError("Please type the name of a stall.");
            return;
        }

        try {

            const stalls = await loadAllStalls();

            // An exact name match always wins (case-insensitive)
            const exactMatch = stalls.find(
                stall => (stall.stall_name || "").trim().toLowerCase() === term
            );

            if (exactMatch) {
                window.location.href = menuUrl(exactMatch);
                return;
            }

            // Otherwise any stall whose name contains the search text
            const matches = stalls.filter(
                stall => (stall.stall_name || "").toLowerCase().includes(term)
            );

            if (matches.length === 0) {
                showError(`No stall found for "${rawTerm}". Please check the spelling and try again.`);
            } else if (matches.length === 1) {
                window.location.href = menuUrl(matches[0]);
            } else {
                showMatches(matches);
            }

        } catch (error) {

            console.error("Error searching stalls:", error);
            showError("Unable to search right now. Please try again later.");

        }

    });

    searchInput.addEventListener("input", clearFeedback);

    async function loadHomeWallet() {
        const walletEl = document.getElementById("walletAmount");
        if (!walletEl) return;
        try {
            const authRes = await fetch("/auth/me");
            if (!authRes.ok) return;
            const authData = await authRes.json();
            const memberId = authData?.member?.member_id;
            if (!memberId) return;
            const res = await fetch(`/wallet/${memberId}`);
            if (res.ok) {
                const wallet = await res.json();
                walletEl.textContent = `$${Number(wallet.wallet_balance || 0).toFixed(2)}`;
            }
        } catch {}
    }
    loadHomeWallet();

    async function loadWeeklySpendingProgress() {
        const spentEl = document.getElementById("spentAmount");
        const budgetEl = document.getElementById("budgetAmount");
        const progressFill = document.getElementById("progressFill");
        const progressBar = document.getElementById("progressBar");
        const spendingNote = document.getElementById("spendingNote");

        if (!spentEl || !budgetEl || !progressFill) return;

        try {
            const res = await fetch("/wallet/budget-goal");
            if (!res.ok) return;

            const data = await res.json();
            spentEl.textContent = `$${data.spentThisWeek.toFixed(2)}`;
            budgetEl.textContent = `$${data.weeklyBudget.toFixed(2)}`;

            const clampedPercent = Math.min(100, Math.max(0, data.percentage));
            progressFill.style.width = `${clampedPercent}%`;
            progressBar.setAttribute("aria-valuenow", String(clampedPercent));

            if (data.status === "exceeded") {
                progressFill.style.backgroundColor = "#dc2626";
                spendingNote.textContent = `Alert: You are $${(data.spentThisWeek - data.weeklyBudget).toFixed(2)} over your weekly limit.`;
                spendingNote.style.color = "#dc2626";
            } else if (data.status === "warning") {
                progressFill.style.backgroundColor = "#f59e0b";
                spendingNote.textContent = `Caution: ${data.percentage}% used. $${data.remaining.toFixed(2)} remaining.`;
                spendingNote.style.color = "#b45309";
            } else {
                progressFill.style.backgroundColor = "#10b981";
                spendingNote.textContent = `On track: $${data.remaining.toFixed(2)} remaining this week.`;
                spendingNote.style.color = "#059669";
            }
        } catch {}
    }
    loadWeeklySpendingProgress();

});