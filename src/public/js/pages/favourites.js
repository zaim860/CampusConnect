document.addEventListener("DOMContentLoaded", () => {

    const FAVOURITES_API_URL = '/api/favourites';
    const CART_API_URL = '/api/cart/add';

    // Same fallback image as foodMenus.js
    const DEFAULT_FOOD_IMAGE = 'images/default-food.jpg';


    // =====================================
    // Page elements
    // =====================================

    const favCount = document.getElementById("favCount");
    const courtFilter = document.getElementById("courtFilter");
    const pageMessage = document.getElementById("pageMessage");
    const favouritesGroups = document.getElementById("favouritesGroups");

    // All favourites from the API
    let allFavourites = [];

    // Currently selected food court filter ("all" or a food court ID)
    let selectedCourt = "all";

    // Foods unfavourited on this visit. They stay on the page with an empty heart
    // so the user can favourite them again, and disappear the next time the page loads.
    let removedIds = new Set();

    // Food courts the user has folded closed (stay closed while on this page)
    let collapsedCourts = new Set();


    // =====================================
    // Helpers
    // =====================================

    // Stops food names etc. from being read as HTML
    function escapeHtml(text) {

        return String(text ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[char]));

    }

    function formatPrice(price) {

        return '$' + Number(price).toFixed(2);

    }

    function isRemoved(foodId) {

        return removedIds.has(String(foodId));

    }

    // Number of foods that are still favourited
    function countActive(foods) {

        return foods.filter(food => !isRemoved(food.foodId)).length;

    }

    function pluralise(count, word) {

        return `${count} ${word}${count === 1 ? '' : 's'}`;

    }

    function showPageMessage(icon, title, text, isEmpty = false) {

        pageMessage.className = isEmpty ? 'page-message empty' : 'page-message';

        pageMessage.innerHTML = `
            <i class="fa-solid ${icon}"></i>
            <h3>${escapeHtml(title)}</h3>
            <p>${escapeHtml(text)}</p>
            ${isEmpty ? `
                <a href="/foodStalls.html" class="browse-btn">
                    <i class="fa-solid fa-utensils"></i> Browse Food Stalls
                </a>
            ` : ''}
        `;

        pageMessage.hidden = false;
        favouritesGroups.hidden = true;
        courtFilter.hidden = true;

    }


    // =====================================
    // Group favourites: food court -> stall -> foods
    // =====================================

    function groupFavourites(favourites) {

        const courts = [];

        favourites.forEach(food => {

            // Find (or create) the food court group
            let court = courts.find(c => c.foodCourtId === food.foodCourtId);

            if (!court) {
                court = {
                    foodCourtId: food.foodCourtId,
                    foodCourtName: food.foodCourtName,
                    stalls: [],
                    count: 0
                };
                courts.push(court);
            }

            // Find (or create) the stall group inside that food court
            let stall = court.stalls.find(s => s.stallId === food.stallId);

            if (!stall) {
                stall = {
                    stallId: food.stallId,
                    stallName: food.stallName,
                    stallLocation: food.stallLocation,
                    foods: []
                };
                court.stalls.push(stall);
            }

            stall.foods.push(food);

            if (!isRemoved(food.foodId)) {
                court.count++;
            }

        });

        return courts;

    }


    // =====================================
    // Render food court filter
    // =====================================

    function renderCourtFilter(courts) {

        let html = `
            <button class="court-filter-btn ${selectedCourt === 'all' ? 'active' : ''}" data-court="all">
                All <span class="filter-count">(${countActive(allFavourites)})</span>
            </button>
        `;

        courts.forEach(court => {

            html += `
                <button class="court-filter-btn ${String(selectedCourt) === String(court.foodCourtId) ? 'active' : ''}" data-court="${court.foodCourtId}">
                    ${escapeHtml(court.foodCourtName)}
                    <span class="filter-count">(${court.count})</span>
                </button>
            `;

        });

        courtFilter.innerHTML = html;
        courtFilter.hidden = false;

    }


    // =====================================
    // Render one favourite (a single compact row)
    // =====================================

    function renderFoodRow(food) {

        const available = food.isAvailable;
        const removed = isRemoved(food.foodId);

        return `
            <div class="fav-row ${available ? '' : 'unavailable'}">

                <img
                    class="fav-thumb"
                    src="${escapeHtml(food.foodImage || DEFAULT_FOOD_IMAGE)}"
                    alt="${escapeHtml(food.foodName)}"
                    onerror="this.onerror=null; this.src='${DEFAULT_FOOD_IMAGE}';"
                >

                <div class="fav-info">
                    <div class="fav-name">${escapeHtml(food.foodName)}</div>
                    <div class="fav-meta">
                        ${food.foodCategory ? `${escapeHtml(food.foodCategory)} · ` : ''}
                        <span class="fav-price">${formatPrice(food.price)}</span>
                        ${available ? '' : ' · <span class="fav-unavailable">Unavailable</span>'}
                    </div>
                </div>

                <button class="fav-icon-btn fav-add-btn" data-food-id="${food.foodId}"
                    title="${available ? 'Add to cart' : 'Unavailable'}"
                    aria-label="Add ${escapeHtml(food.foodName)} to cart"
                    ${available ? '' : 'disabled'}>
                    <i class="fa-solid fa-cart-plus"></i>
                </button>

                <button class="fav-icon-btn fav-heart-btn" data-food-id="${food.foodId}"
                    title="${removed ? 'Add to favourites' : 'Remove from favourites'}"
                    aria-label="${removed ? 'Add' : 'Remove'} ${escapeHtml(food.foodName)} ${removed ? 'to' : 'from'} favourites"
                    aria-pressed="${!removed}">
                    <i class="${removed ? 'fa-regular' : 'fa-solid'} fa-heart"></i>
                </button>

            </div>
        `;

    }


    // =====================================
    // Render favourites grouped by food court and stall
    // =====================================

    function renderFavourites() {

        favCount.textContent = pluralise(countActive(allFavourites), 'item');

        if (allFavourites.length === 0) {

            showPageMessage('fa-heart', 'No favourites yet', 'Tap the heart on any food to save it here.', true);
            return;

        }

        const courts = groupFavourites(allFavourites);

        // If the selected food court no longer has favourites, go back to "All"
        if (selectedCourt !== 'all' && !courts.some(c => String(c.foodCourtId) === String(selectedCourt))) {
            selectedCourt = 'all';
        }

        renderCourtFilter(courts);

        const courtsToShow = selectedCourt === 'all'
            ? courts
            : courts.filter(c => String(c.foodCourtId) === String(selectedCourt));

        let html = '';

        courtsToShow.forEach(court => {

            const isOpen = !collapsedCourts.has(String(court.foodCourtId));

            html += `
                <details class="court-card" data-court-id="${court.foodCourtId}" ${isOpen ? 'open' : ''}>

                    <summary class="court-summary">
                        <span class="court-name">
                            <i class="fa-solid fa-building"></i> ${escapeHtml(court.foodCourtName)}
                        </span>
                        <span class="court-count" title="${pluralise(court.count, 'favourite')}">${court.count}</span>
                        <i class="fa-solid fa-chevron-down court-chevron"></i>
                    </summary>
            `;

            court.stalls.forEach(stall => {

                // Don't repeat the food court name if the stall location is the same
                const showLocation = stall.stallLocation && stall.stallLocation !== court.foodCourtName;

                html += `
                    <div class="stall-block">

                        <div class="stall-header">
                            <div class="stall-title">
                                <i class="fa-solid fa-store"></i>
                                <span>${escapeHtml(stall.stallName)}${showLocation ? ` · ${escapeHtml(stall.stallLocation)}` : ''}</span>
                            </div>

                            <a href="/foodMenus.html?stallId=${encodeURIComponent(stall.stallId)}" class="stall-menu-link">
                                View menu <i class="fa-solid fa-angle-right"></i>
                            </a>
                        </div>

                        ${stall.foods.map(renderFoodRow).join('')}

                    </div>
                `;

            });

            html += `</details>`;

        });

        favouritesGroups.innerHTML = html;

        pageMessage.hidden = true;
        favouritesGroups.hidden = false;

    }


    // =====================================
    // Unfavourite / favourite again
    // =====================================

    async function toggleFavourite(foodId, button) {

        const wasRemoved = isRemoved(foodId);

        button.disabled = true;

        try {

            const response = wasRemoved
                ? await fetch(FAVOURITES_API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ foodId: Number(foodId) })
                })
                : await fetch(`${FAVOURITES_API_URL}/${encodeURIComponent(foodId)}`, {
                    method: 'DELETE'
                });

            if (response.status === 401) {
                window.location.assign('/login.html');
                return;
            }

            const data = await response.json().catch(() => ({}));

            // 404 on remove means it was already not a favourite, so treat it as removed
            if (!response.ok && !(!wasRemoved && response.status === 404)) {
                throw new Error(data.error || 'Failed to update favourites.');
            }

            // Keep the row on the page, just switch the heart
            if (wasRemoved) {
                removedIds.delete(String(foodId));
            } else {
                removedIds.add(String(foodId));
            }

            renderFavourites();

        } catch (error) {

            console.error('Error updating favourite:', error);

            alert(error.message);

            button.disabled = false;

        }

    }


    // =====================================
    // Add to cart
    // =====================================

    async function addToCart(foodId, button) {

        const originalHtml = button.innerHTML;

        button.disabled = true;
        button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';

        try {

            const response = await fetch(CART_API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ foodId: Number(foodId), quantity: 1 })
            });

            if (response.status === 401) {
                window.location.assign('/login.html');
                return;
            }

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.error || 'Failed to add to cart.');
            }

            button.innerHTML = '<i class="fa-solid fa-check"></i>';
            button.title = 'Added to cart';

        } catch (error) {

            console.error('Error adding to cart:', error);

            button.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>';
            button.title = 'Failed, try again';

        }

        // Put the button back after a short moment
        setTimeout(() => {
            button.innerHTML = originalHtml;
            button.title = 'Add to cart';
            button.disabled = false;
        }, 1500);

    }


    // =====================================
    // Clicks
    // =====================================

    // Food court filter buttons
    courtFilter.addEventListener('click', event => {

        const filterBtn = event.target.closest('.court-filter-btn');

        if (!filterBtn) return;

        selectedCourt = filterBtn.dataset.court;

        renderFavourites();

    });

    // Remember which food courts are folded closed
    // ("toggle" does not bubble, so listen in the capture phase)
    favouritesGroups.addEventListener('toggle', event => {

        const courtCard = event.target.closest('.court-card');

        if (!courtCard) return;

        if (courtCard.open) {
            collapsedCourts.delete(courtCard.dataset.courtId);
        } else {
            collapsedCourts.add(courtCard.dataset.courtId);
        }

    }, true);

    // Heart and Add to Cart buttons on each row
    favouritesGroups.addEventListener('click', event => {

        const heartBtn = event.target.closest('.fav-heart-btn');

        if (heartBtn) {
            toggleFavourite(heartBtn.dataset.foodId, heartBtn);
            return;
        }

        const addBtn = event.target.closest('.fav-add-btn');

        if (addBtn && !addBtn.disabled) {
            addToCart(addBtn.dataset.foodId, addBtn);
        }

    });


    // =====================================
    // Load favourites
    // =====================================

    async function loadFavourites() {

        try {

            const response = await fetch(FAVOURITES_API_URL, { cache: 'no-store' });

            if (response.status === 401) {
                window.location.assign('/login.html');
                return;
            }

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.error || 'Failed to load favourites.');
            }

            allFavourites = data.favourites;

            // Fresh load: anything unfavourited before is no longer in the list
            removedIds = new Set();

            renderFavourites();

        } catch (error) {

            console.error('Error loading favourites:', error);

            favCount.textContent = '-';

            showPageMessage('fa-triangle-exclamation', 'Unable to load favourites', error.message);

        }

    }

    loadFavourites();

    // If the user comes back with the browser's Back button, the browser may show
    // the old copy of the page. Reload the list so unfavourited foods are gone.
    window.addEventListener('pageshow', event => {

        if (event.persisted) {
            loadFavourites();
        }

    });

});