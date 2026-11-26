document.addEventListener("DOMContentLoaded", () => {

    const balanceAmount = document.getElementById("balanceAmount");
    const balanceSub = document.getElementById("balanceSub");
    const eyeBtn = document.getElementById("eyeBtn");
    const txList = document.getElementById("txList");
    const weekChart = document.getElementById("weekChart");

    let balance = 0;
    let hidden = localStorage.getItem("wallet_hidden") === "1";

    const money = n => `$${Number(n || 0).toFixed(2)}`;

    // =========================
    // BALANCE (show / hide)
    // =========================
    function renderBalance() {
        balanceAmount.textContent = hidden ? "$••••" : money(balance);
        eyeBtn.innerHTML = `<i class="fa-solid ${hidden ? "fa-eye-slash" : "fa-eye"}"></i>`;
        eyeBtn.setAttribute("aria-label", hidden ? "Show balance" : "Hide balance");
        eyeBtn.setAttribute("aria-pressed", String(hidden));
    }

    eyeBtn.addEventListener("click", () => {
        hidden = !hidden;
        localStorage.setItem("wallet_hidden", hidden ? "1" : "0");
        renderBalance();
    });

    // =========================
    // TRANSACTIONS
    // =========================
    const TYPES = {
        topup:      { icon: "fa-plus",                  label: "Top up",     sign: "+", cls: "in" },
        refund:     { icon: "fa-rotate-left",           label: "Refund",     sign: "+", cls: "in" },
        withdrawal: { icon: "fa-arrow-up-from-bracket", label: "Withdrawal", sign: "-", cls: "" },
        expense:    { icon: "fa-utensils",              label: "Expense",    sign: "-", cls: "" }
    };

    function renderRecent(list) {
        txList.innerHTML = "";

        if (list === null) {
            txList.innerHTML = `<li class="empty">Couldn't load your activity.<br>Please refresh the page.</li>`;
            return;
        }

        if (list.length === 0) {
            txList.innerHTML = `<li class="empty">No activity yet.<br><a href="/topup.html">Top up your wallet</a> to get started.</li>`;
            return;
        }

        list.slice(0, 5).forEach(tx => {
            const t = TYPES[tx.type] || TYPES.expense;
            const li = document.createElement("li");
            li.className = "tx";
            li.innerHTML = `
                <span class="tx-icon ${t.cls}"><i class="fa-solid ${t.icon}"></i></span>
                <div class="tx-info">
                    <p class="tx-title"></p>
                    <p class="tx-date"></p>
                </div>
                <span class="tx-amount ${t.cls}"></span>`;
            li.querySelector(".tx-title").textContent = tx.description || t.label;
            li.querySelector(".tx-date").textContent =
                new Date(tx.created_at).toLocaleDateString("en-SG", { day: "numeric", month: "short" });
            li.querySelector(".tx-amount").textContent = `${t.sign}${money(tx.amount)}`;
            txList.appendChild(li);
        });
    }

    // =========================
    // WEEKLY SPENDING (last 7 days)
    // =========================
    function renderWeek(list) {
        const days = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setHours(0, 0, 0, 0);
            d.setDate(d.getDate() - i);
            days.push({ date: d, spent: 0, label: d.toLocaleDateString("en-SG", { weekday: "short" }) });
        }

        let added = 0;
        list.forEach(tx => {
            const when = new Date(tx.created_at);
            when.setHours(0, 0, 0, 0);
            const day = days.find(d => d.date.getTime() === when.getTime());
            if (!day) return;
            const amt = parseFloat(tx.amount) || 0;
            if (tx.type === "expense") day.spent += amt;
            if (tx.type === "topup") added += amt;
        });

        const spent = days.reduce((sum, d) => sum + d.spent, 0);
        const max = Math.max(...days.map(d => d.spent), 1);

        document.getElementById("weekSpent").textContent = money(spent);
        document.getElementById("weekAdded").textContent = money(added);
        document.getElementById("weekAvg").textContent = money(spent / 7);
        document.getElementById("weekRange").textContent =
            `${days[0].date.toLocaleDateString("en-SG", { day: "numeric", month: "short" })} - ` +
            `${days[6].date.toLocaleDateString("en-SG", { day: "numeric", month: "short" })}`;

        weekChart.innerHTML = "";
        days.forEach((d, i) => {
            const col = document.createElement("div");
            col.className = "day" + (i === 6 ? " today" : "");
            col.title = `${d.label}: ${money(d.spent)}`;
            col.innerHTML = `<div class="day-bar" style="height:${Math.max((d.spent / max) * 100, 3)}%"></div>
                             <span class="day-label">${d.label}</span>`;
            weekChart.appendChild(col);
        });
    }

    async function loadBudgetGoal() {
        const goalValueEl = document.getElementById("goalBudgetValue");
        const progressFill = document.getElementById("goalProgressFill");
        const statusNote = document.getElementById("goalStatusNote");
        const editBtn = document.getElementById("editBudgetBtn");

        if (!goalValueEl || !progressFill) return;

        try {
            const res = await fetch("/wallet/budget-goal");
            if (!res.ok) return;

            const data = await res.json();
            goalValueEl.textContent = `$${data.weeklyBudget.toFixed(2)}`;

            const clamped = Math.min(100, Math.max(0, data.percentage));
            progressFill.style.width = `${clamped}%`;

            if (data.status === "exceeded") {
                progressFill.style.backgroundColor = "#dc2626";
                statusNote.textContent = `Over limit by $${(data.spentThisWeek - data.weeklyBudget).toFixed(2)}`;
                statusNote.style.color = "#dc2626";
            } else if (data.status === "warning") {
                progressFill.style.backgroundColor = "#f59e0b";
                statusNote.textContent = `${data.percentage}% spent • $${data.remaining.toFixed(2)} remaining`;
                statusNote.style.color = "#b45309";
            } else {
                progressFill.style.backgroundColor = "#10b981";
                statusNote.textContent = `On track • $${data.remaining.toFixed(2)} remaining`;
                statusNote.style.color = "#059669";
            }
        } catch {}

        if (editBtn && !editBtn.dataset.bound) {
            editBtn.dataset.bound = "true";
            editBtn.addEventListener("click", async () => {
                const current = parseFloat(goalValueEl.textContent.replace("$", "")) || 100;
                const input = prompt("Enter your new weekly budget limit ($):", String(current));
                if (!input) return;

                const num = parseFloat(input);
                if (isNaN(num) || num < 1 || num > 5000) {
                    alert("Please enter a valid amount between $1.00 and $5,000.00");
                    return;
                }

                const updateRes = await fetch("/wallet/budget-goal", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ weeklyBudget: num }),
                });

                if (updateRes.ok) {
                    loadBudgetGoal();
                } else {
                    const errData = await updateRes.json().catch(() => ({}));
                    alert(errData.error || "Failed to update weekly budget.");
                }
            });
        }
    }
    // =========================
    // EXPORT STATEMENT (shared popup: js/components/exportStatement.js)
    // =========================
    let allTransactions = [];
    document.getElementById("exportBtn").addEventListener("click", e => {
        e.preventDefault();
        ExportStatement.open({ transactions: allTransactions, showPeriod: true, opener: e.currentTarget });
    });

    // =========================
    // INIT (via security code gate)
    // =========================
    window.protectBudget(data => {
    balance = Number(data.balance) || 0;
    balanceSub.textContent = balance === 0
        ? "Your wallet is empty. Top up to start ordering." : "Ready to spend at campus stalls.";
    const transactions = Array.isArray(data.transactions)
        ? [...data.transactions] : [];
    transactions.sort((a, b) =>
        new Date(b.created_at) - new Date(a.created_at));
    allTransactions = transactions;
    renderBalance();
    renderRecent(transactions);
    renderWeek(transactions);
    loadBudgetGoal();
});
});