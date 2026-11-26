document.addEventListener("DOMContentLoaded", () => {
  // Elements
  const heroWalletBalance = document.getElementById("heroWalletBalance");
  const statTotalTopup = document.getElementById("statTotalTopup");
  const statTotalOutflow = document.getElementById("statTotalOutflow");
  const statWeekSpent = document.getElementById("statWeekSpent");
  const statTotalCount = document.getElementById("statTotalCount");
  const recordCountBadge = document.getElementById("recordCountBadge");

  const typeTabs = document.querySelectorAll(".type-tab");
  const searchTxInput = document.getElementById("searchTxInput");
  const timeFilterSelect = document.getElementById("timeFilterSelect");
  const refreshBtn = document.getElementById("refreshBtn");
  const transactionList = document.getElementById("transactionList");

  let activeType = "all";
  let currentItems = []; // what is currently shown (after tab / search / time filters)

  async function getMemberId() {
    if (window.loggedInMemberId) return window.loggedInMemberId;
    const stored = localStorage.getItem("member_id") || sessionStorage.getItem("member_id");
    if (stored) {
      window.loggedInMemberId = Number(stored);
      return window.loggedInMemberId;
    }
    try {
      const res = await fetch("/auth/me");
      if (res.ok) {
        const data = await res.json();
        if (data && data.member && data.member.member_id) {
          window.loggedInMemberId = data.member.member_id;
          sessionStorage.setItem("member_id", String(data.member.member_id));
          return window.loggedInMemberId;
        }
      }
    } catch {}
    window.location.href = "/login.html";
    return null;
  }

  const formatMoney = (n) => `$${Number(n || 0).toFixed(2)}`;

  async function loadSummary() {
    try {
      const memberId = await getMemberId();
      if (!memberId) return;
      const res = await fetch(`/api/expenses/summary?memberId=${memberId}`);
      if (!res.ok) return;
      const data = await res.json();

      heroWalletBalance.textContent = `${formatMoney(data.walletBalance)} SGD`;
      statTotalTopup.textContent = `+${formatMoney(data.totalToppedUp)}`;
      statTotalOutflow.textContent = `-${formatMoney(data.totalOutflow)}`;
      statWeekSpent.textContent = `-${formatMoney(data.weekSpent)}`;
      statTotalCount.textContent = data.totalCount;
    } catch (err) {
      console.error("Failed to load summary:", err);
    }
  }

  async function loadTransactions() {
    transactionList.innerHTML = `
      <li class="empty-state">
        <i class="fa-solid fa-spinner fa-spin" style="color: var(--primary-blue);"></i>
        <h3>Loading transactions...</h3>
      </li>
    `;

    const memberId = await getMemberId();
    if (!memberId) return;

    const search = searchTxInput.value.trim();
    const timeRange = timeFilterSelect.value;

    let startDate = "";
    const now = new Date();
    if (timeRange === "month") {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    } else if (timeRange === "week") {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      startDate = d.toISOString();
    }

    const params = new URLSearchParams({
      memberId: memberId,
      type: activeType,
    });
    if (startDate) params.append("startDate", startDate);
    if (search) params.append("search", search);

    try {
      const res = await fetch(`/api/expenses?${params.toString()}`);
      const data = await res.json();
      const items = data.expenses || [];
      currentItems = items;

      recordCountBadge.textContent = `${items.length} transaction${items.length === 1 ? "" : "s"}`;

      if (items.length === 0) {
        transactionList.innerHTML = `
          <li class="empty-state">
            <i class="fa-solid fa-clock-rotate-left"></i>
            <h3>No transactions found</h3>
            <p style="font-size: 13px;">No transaction records match your selected filters.</p>
          </li>
        `;
        return;
      }

      transactionList.innerHTML = "";
      items.forEach((item) => {
        const li = document.createElement("li");
        li.className = "tx-item";

        // Determine badge style & icon based on trsc_type
        let iconHtml = '<i class="fa-solid fa-receipt"></i>';
        let badgeCls = "expense";
        let typeLabel = "Expense";

        if (item.trsc_type === "TOP_UP") {
          iconHtml = '<i class="fa-solid fa-arrow-down"></i>';
          badgeCls = "topup";
          typeLabel = "Top-Up";
        } else if (item.trsc_type === "WITHDRAWAL") {
          iconHtml = '<i class="fa-solid fa-arrow-up-from-bracket"></i>';
          badgeCls = "withdrawal";
          typeLabel = "Withdrawal";
        } else if (item.trsc_type === "REFUND") {
          iconHtml = '<i class="fa-solid fa-rotate-left"></i>';
          badgeCls = "refund";
          typeLabel = "Refund";
        } else if (item.trsc_type === "PURCHASE") {
          iconHtml = '<i class="fa-solid fa-utensils"></i>';
          badgeCls = "purchase";
          typeLabel = "Order Purchase";
        }

        const dateObj = new Date(item.date_of_trsc);
        const formattedDate = !isNaN(dateObj)
          ? dateObj.toLocaleDateString("en-SG", {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })
          : "N/A";

        const stripeRefHtml = item.stripe_reference_id
          ? `<span class="code-ref" title="Reference ID">${escapeHtml(item.stripe_reference_id)}</span>`
          : "";

        li.innerHTML = `
          <div class="tx-icon-badge ${badgeCls}">
            ${iconHtml}
          </div>
          <div class="tx-details">
            <div class="tx-title" title="${escapeHtml(item.description)}">
              ${escapeHtml(item.description || typeLabel)}
            </div>
            <div class="tx-meta">
              <span class="badge-tag ${badgeCls}">${typeLabel}</span>
              <span>•</span>
              <span><i class="fa-regular fa-calendar"></i> ${formattedDate}</span>
              ${stripeRefHtml}
            </div>
          </div>
          <div class="tx-amount-wrap">
            <div class="tx-amount-val ${item.isCredit ? "in" : "out"}">
              ${item.sign}${formatMoney(item.amount)} <small style="font-size: 11px;">SGD</small>
            </div>
          </div>
          <button class="tx-delete-btn" data-id="${item.trsc_id}" title="Delete record">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        `;

        li.querySelector(".tx-delete-btn").addEventListener("click", () => {
          handleDelete(item.trsc_id, item.description, item.amount);
        });

        transactionList.appendChild(li);
      });
    } catch (err) {
      console.error("Failed to load transactions:", err);
      transactionList.innerHTML = `
        <li class="empty-state">
          <i class="fa-solid fa-circle-exclamation" style="color: #ef4444;"></i>
          <h3>Failed to load transactions</h3>
          <p>Please check your connection and try again.</p>
        </li>
      `;
    }
  }

  async function handleDelete(trscId, desc, amt) {
    if (!confirm(`Are you sure you want to delete this transaction record:\n"${desc}" (${formatMoney(amt)})?`)) {
      return;
    }

    try {
      const memberId = await getMemberId();
      if (!memberId) return;
      const res = await fetch(`/api/expenses/${trscId}?memberId=${memberId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        await Promise.all([loadSummary(), loadTransactions()]);
      } else {
        const data = await res.json();
        alert(data.error || "Could not delete transaction record.");
      }
    } catch (err) {
      console.error("Delete failed:", err);
      alert("Network error deleting transaction.");
    }
  }

  // --- 4. EVENT LISTENERS ---
  typeTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      typeTabs.forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      activeType = tab.getAttribute("data-type") || "all";
      loadTransactions();
    });
  });

  document.getElementById("exportBtn").addEventListener("click", (e) => {
    const typeMap = { TOP_UP: "topup", WITHDRAWAL: "withdrawal", REFUND: "refund" };
    ExportStatement.open({
      transactions: currentItems.map((i) => ({
        type: typeMap[i.trsc_type] || "expense",
        label: i.trsc_type === "PURCHASE" ? "Order Purchase" : undefined,
        amount: i.amount,
        description: i.description,
        created_at: i.date_of_trsc,
        reference: i.stripe_reference_id,
      })),
      showPeriod: false,
      note: "Exports what is currently shown (your tab, search and time filters)",
      opener: e.currentTarget,
    });
  });

  timeFilterSelect.addEventListener("change", loadTransactions);
  refreshBtn.addEventListener("click", () => {
    loadSummary();
    loadTransactions();
  });

  let searchTimeout = null;
  searchTxInput.addEventListener("input", () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(loadTransactions, 250);
  });

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str || "";
    return div.innerHTML;
  }

  // Initial load
  loadSummary();
  loadTransactions();
});