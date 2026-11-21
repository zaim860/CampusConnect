document.addEventListener("DOMContentLoaded", () => {

    const searchForm = document.getElementById("searchForm");
    const searchInput = document.getElementById("searchInput");

    // Cached list of every stall, loaded on the first search
    let allStalls = null;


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

});