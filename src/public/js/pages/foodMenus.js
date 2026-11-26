document.addEventListener("DOMContentLoaded", () => {

    const stallName = document.getElementById("stallName");
    const stallDescription = document.getElementById("stallDescription");
    const searchInput = document.getElementById("searchInput");
    const categoryList = document.getElementById("categoryList");
    const menuGrid = document.getElementById("menuGrid");
    const menuCount = document.getElementById("menuCount");

    // Popup elements
    const foodModal = document.getElementById("foodModal");
    const modalCloseBtn = document.getElementById("modalCloseBtn");
    const modalFoodImage = document.getElementById("modalFoodImage");
    const modalFoodCategory = document.getElementById("modalFoodCategory");
    const modalFoodName = document.getElementById("modalFoodName");
    const modalStallName = document.getElementById("modalStallName");
    const modalFoodPrice = document.getElementById("modalFoodPrice");
    const modalFoodDescription = document.getElementById("modalFoodDescription");
    const modalQuantity = document.getElementById("modalQuantity");
    const qtyMinusBtn = document.getElementById("qtyMinusBtn");
    const qtyPlusBtn = document.getElementById("qtyPlusBtn");
    const modalTotal = document.getElementById("modalTotal");
    const modalAddCartBtn = document.getElementById("modalAddCartBtn");
    const modalFavBtn = document.getElementById("modalFavBtn");

    // Feedback elements
    const avgRatingEl = document.getElementById("avgRating");
    const avgRatingStarsEl = document.getElementById("avgRatingStars");
    const totalReviewsEl = document.getElementById("totalReviews");
    const feedbackOrderNotice = document.getElementById("feedbackOrderNotice");
    const feedbackForm = document.getElementById("feedbackForm");
    const feedbackFormTitle = document.getElementById("feedbackFormTitle");
    const starPicker = document.getElementById("starPicker");
    const starPickerLabel = document.getElementById("starPickerLabel");
    const feedbackComment = document.getElementById("feedbackComment");
    const feedbackStatus = document.getElementById("feedbackStatus");
    const feedbackSubmitBtn = document.getElementById("feedbackSubmitBtn");
    const feedbackCancelBtn = document.getElementById("feedbackCancelBtn");
    const feedbackList = document.getElementById("feedbackList");

    // Cart API route
    const CART_API_URL = '/api/cart/add';

    // Favourites API route
    const FAVOURITES_API_URL = '/api/favourites';

    // Original Add to Cart button content, so we can put it back after
    const ADD_CART_BTN_HTML = modalAddCartBtn.innerHTML;

    // Read the stall ID from the URL, e.g. foodMenus.html?stallId=3
    const stallId = new URLSearchParams(window.location.search).get("stallId");

    // Store all food items for this stall
    let allFoodItems = [];

    // Store currently selected food category
    let selectedCategory = "all";

    // Store the current stall's name (shown in the popup)
    let currentStallName = "";

    // Store the food item shown in the popup
    let selectedFood = null;

    // Stops the user clicking Add to Cart twice while it is still saving
    let isAddingToCart = false;

    // Food IDs the logged-in member has favourited
    let favouriteIds = new Set();

    // Stops the user clicking the heart twice while it is still saving
    let isTogglingFavourite = false;
    // Feedback state
    let selectedRating = 0;
    let editingFeedbackId = null;


    function showMessage(title, text) {

        menuGrid.innerHTML = `
            <div class="no-results">
                <h3>${title}</h3>
                <p>${text}</p>
            </div>
        `;

    }

    function formatPrice(price) {

        // PostgreSQL DECIMAL comes back as a string, e.g. "4.50"
        return '$' + Number(price).toFixed(2);

    }


    // Render Stall

    function renderStall(stall) {

        document.title = `CampusConnect | ${stall.stall_name}`;

        currentStallName = stall.stall_name;

        stallName.textContent = stall.stall_name;

        stallDescription.textContent =
            stall.stall_description || 'No description available.';

    }


    // Render food categories

    function renderCategories(foodCategories) {

        categoryList.innerHTML = '';

        // Create All Categories button
        const allButton = document.createElement('button');

        allButton.className = 'category-btn active';
        allButton.textContent = 'All Categories';

        allButton.addEventListener('click', () => {

            selectCategory('all', allButton);

        });

        categoryList.appendChild(allButton);


        // Create a button for every food category in the database
        foodCategories.forEach(category => {

            const categoryButton = document.createElement('button');

            categoryButton.className = 'category-btn';
            categoryButton.textContent = category.food_category_name;

            categoryButton.addEventListener('click', () => {

                selectCategory(category.food_category_name, categoryButton);

            });

            categoryList.appendChild(categoryButton);

        });

    }


    // Select Food Category

    function selectCategory(categoryName, selectedButton) {

        selectedCategory = categoryName;

        categoryList.querySelectorAll('.category-btn').forEach(button => {

            button.classList.remove('active');

        });

        selectedButton.classList.add('active');

        displayFoodItems();

    }


    // Display and filter food

    function displayFoodItems() {

        const searchTerm = searchInput.value.trim().toLowerCase();

        // Filter by category and search text
        const filteredItems = [];

        allFoodItems.forEach(item => {

            const matchesCategory =
                selectedCategory === 'all' ||
                item.food_category_name === selectedCategory;

            const matchesSearch =
                searchTerm === '' ||
                (item.food_name || '').toLowerCase().includes(searchTerm) ||
                (item.food_short_description || '').toLowerCase().includes(searchTerm);

            if (matchesCategory && matchesSearch) {
                filteredItems.push(item);
            }

        });

        // Update item count
        menuCount.textContent =
            filteredItems.length +
            (filteredItems.length === 1 ? ' item' : ' items');


        // Display message if no food is found
        if (filteredItems.length === 0) {

            if (searchTerm !== '') {
                showMessage('No food found', 'No food matches your search.');
            } else if (selectedCategory !== 'all') {
                showMessage('No food found', 'There is no food in this category.');
            } else {
                showMessage('No food found', 'This stall has no food on its menu yet.');
            }

            return;

        }


        menuGrid.innerHTML = '';

        // Display each food item
        filteredItems.forEach(item => {

            const available = item.is_available;

            const menuCard = document.createElement('div');

            menuCard.className = available ? 'menu-card' : 'menu-card unavailable';

            // Store the food ID so the popup knows which food was clicked
            menuCard.dataset.foodId = item.food_id;

            menuCard.innerHTML = `

                <img
                    src="${item.food_image || 'images/default-food.jpg'}"
                    alt="${item.food_name}"
                >

                <div class="menu-details">

                    <span class="menu-category">${item.food_category_name}</span>

                    <h3>${item.food_name}</h3>

                    <p class="menu-description">
                        ${item.food_short_description || 'No description available.'}
                    </p>

                    <div class="menu-info">

                        <span class="price">${formatPrice(item.price)}</span>

                        <span class="availability ${available ? 'available' : 'unavailable'}">
                            ${available ? 'Available' : 'Unavailable'}
                        </span>

                    </div>

                </div>

            `;

            menuGrid.appendChild(menuCard);

        });

    }


    // =====================================
    // Food popup
    // =====================================

    function openFoodModal(item) {

        selectedFood = item;

        modalFoodImage.src = item.food_image || 'images/default-food.jpg';
        modalFoodImage.alt = item.food_name;

        modalFoodCategory.textContent = item.food_category_name;
        modalFoodName.textContent = item.food_name;
        modalStallName.textContent = currentStallName;
        modalFoodPrice.textContent = formatPrice(item.price);

        // Use the long description, fall back to the short one
        modalFoodDescription.textContent =
            item.food_long_description ||
            item.food_short_description ||
            'No description available.';

        modalQuantity.value = 1;

        resetAddCartButton();
        updateFavouriteButton();
        updateOrderBox();

        foodModal.classList.add('open');
        document.body.classList.add('modal-open');

    }

    function closeFoodModal() {

        foodModal.classList.remove('open');
        document.body.classList.remove('modal-open');

        selectedFood = null;

    }

    // Read the quantity (anything invalid, 0 or negative becomes 1)
    function getQuantity() {

        const quantity = parseInt(modalQuantity.value, 10);

        return quantity > 0 ? quantity : 1;

    }

    // Update the total and the − button
    function updateOrderBox() {

        if (!selectedFood) return;

        const quantity = getQuantity();

        modalTotal.textContent = formatPrice(Number(selectedFood.price) * quantity);

        qtyMinusBtn.disabled = quantity <= 1;

    }

    // Put the Add to Cart button back to normal
    function resetAddCartButton() {

        isAddingToCart = false;
        modalAddCartBtn.disabled = false;
        modalAddCartBtn.innerHTML = ADD_CART_BTN_HTML;

    }

    // =====================================
    // Favourites (heart in the popup)
    // =====================================

    // Load which foods the member has already favourited
    async function loadFavouriteIds() {

        try {

            const response = await fetch(`${FAVOURITES_API_URL}/ids`, { cache: 'no-store' });

            // Not logged in: every heart stays empty
            if (!response.ok) return;

            const data = await response.json();

            favouriteIds = new Set(data.foodIds.map(id => String(id)));

        } catch (error) {

            console.error('Error loading favourites:', error);

        }

    }

    // Show an empty or filled heart for the food in the popup
    function updateFavouriteButton() {

        if (!selectedFood) return;

        const isFavourite = favouriteIds.has(String(selectedFood.food_id));

        modalFavBtn.classList.toggle('favourited', isFavourite);
        modalFavBtn.innerHTML = isFavourite
            ? '<i class="fa-solid fa-heart"></i>'
            : '<i class="fa-regular fa-heart"></i>';

        modalFavBtn.title = isFavourite ? 'Remove from favourites' : 'Add to favourites';
        modalFavBtn.setAttribute('aria-label', modalFavBtn.title);
        modalFavBtn.setAttribute('aria-pressed', isFavourite);

    }

    // Add or remove the food in the popup from favourites
    modalFavBtn.addEventListener('click', async () => {

        if (!selectedFood || isTogglingFavourite) return;

        const foodId = String(selectedFood.food_id);
        const isFavourite = favouriteIds.has(foodId);

        isTogglingFavourite = true;
        modalFavBtn.disabled = true;

        try {

            const response = isFavourite
                ? await fetch(`${FAVOURITES_API_URL}/${encodeURIComponent(foodId)}`, {
                    method: 'DELETE'
                })
                : await fetch(FAVOURITES_API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ foodId: Number(foodId) })
                });

            if (response.status === 401) {
                window.location.assign('/login.html');
                return;
            }

            const data = await response.json().catch(() => ({}));

            // 404 on remove means it was already not a favourite, so treat it as removed
            if (!response.ok && !(isFavourite && response.status === 404)) {
                throw new Error(data.error || 'Failed to update favourites.');
            }

            if (isFavourite) {
                favouriteIds.delete(foodId);
            } else {
                favouriteIds.add(foodId);
            }

            updateFavouriteButton();

            // Small "pop" animation on the heart
            modalFavBtn.classList.remove('pop');
            void modalFavBtn.offsetWidth;
            modalFavBtn.classList.add('pop');

        } catch (error) {

            console.error('Error updating favourites:', error);

            alert(error.message);

        } finally {

            isTogglingFavourite = false;
            modalFavBtn.disabled = false;

        }

    });

    // Open the popup when an available food card is clicked
    menuGrid.addEventListener('click', event => {

        const card = event.target.closest('.menu-card');

        if (!card || card.classList.contains('unavailable')) return;

        let clickedFood = null;

        allFoodItems.forEach(item => {

            if (String(item.food_id) === card.dataset.foodId) {
                clickedFood = item;
            }

        });

        if (clickedFood) {
            openFoodModal(clickedFood);
        }

    });

    // − button
    qtyMinusBtn.addEventListener('click', () => {

        modalQuantity.value = getQuantity() - 1;
        modalQuantity.value = getQuantity();

        updateOrderBox();

    });

    // + button
    qtyPlusBtn.addEventListener('click', () => {

        modalQuantity.value = getQuantity() + 1;

        updateOrderBox();

    });

    // Typing a quantity
    modalQuantity.addEventListener('input', updateOrderBox);

    // Fix invalid quantities when the user leaves the box
    modalQuantity.addEventListener('change', () => {

        modalQuantity.value = getQuantity();
        updateOrderBox();

    });

    // Close with the X button
    modalCloseBtn.addEventListener('click', closeFoodModal);

    // Close when clicking the dark area outside the popup
    foodModal.addEventListener('click', event => {

        if (event.target === foodModal) {
            closeFoodModal();
        }

    });

    // Close with the Escape key
    document.addEventListener('keydown', event => {

        if (event.key === 'Escape' && foodModal.classList.contains('open')) {
            closeFoodModal();
        }

    });


    // =====================================
    // Add to Cart
    // =====================================

    modalAddCartBtn.addEventListener('click', async () => {

        if (!selectedFood || isAddingToCart) return;

        const quantity = getQuantity();

        // Show loading state
        isAddingToCart = true;
        modalAddCartBtn.disabled = true;
        modalAddCartBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Adding...';

        try {

            const response = await fetch(CART_API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    foodId: selectedFood.food_id,
                    quantity: quantity
                })
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.error || 'Failed to add item to cart');
            }

            console.log('Added to cart:', data);

            // Show success, then close the popup
            modalAddCartBtn.innerHTML = '<i class="fa-solid fa-check"></i> Added to Cart';

            setTimeout(() => {
                closeFoodModal();
                resetAddCartButton();
            }, 800);

        } catch (error) {

            console.error('Error adding to cart:', error);

            // Show error on the button, then let them try again
            modalAddCartBtn.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> Failed, try again';

            setTimeout(resetAddCartButton, 2000);

        }

    });


    // =====================================
    // Stall Feedback & Reviews
    // =====================================

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function renderStarsHtml(rating) {
        let html = '';
        for (let i = 1; i <= 5; i++) {
            html += i <= Math.round(rating)
                ? '<i class="fa-solid fa-star"></i>'
                : '<i class="fa-regular fa-star"></i>';
        }
        return html;
    }

    function updateStarPicker(value) {
        selectedRating = value;
        starPicker.querySelectorAll('.star-btn').forEach(btn => {
            const starVal = Number(btn.dataset.value);
            const active = starVal <= value;
            btn.classList.toggle('active', active);
            btn.innerHTML = active
                ? '<i class="fa-solid fa-star"></i>'
                : '<i class="fa-regular fa-star"></i>';
        });
        starPickerLabel.textContent = value ? `${value} / 5 stars` : 'Select a rating';
    }

    function resetFeedbackForm() {
        editingFeedbackId = null;
        feedbackFormTitle.textContent = 'Leave a Review';
        feedbackSubmitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Submit Review';
        feedbackCancelBtn.style.display = 'none';
        feedbackComment.value = '';
        updateStarPicker(0);
    }

    function setFeedbackStatus(message, type = '') {
        feedbackStatus.textContent = message;
        feedbackStatus.className = `feedback-status ${type}`;
    }

    starPicker.addEventListener('click', event => {
        const btn = event.target.closest('.star-btn');
        if (!btn) return;
        updateStarPicker(Number(btn.dataset.value));
    });

    feedbackCancelBtn.addEventListener('click', () => {
        resetFeedbackForm();
        setFeedbackStatus('');
    });

    async function loadFeedback() {
        try {
            const res = await fetch(`/api/feedback/stall/${encodeURIComponent(stallId)}`);
            if (!res.ok) throw new Error('Failed to load reviews');
            const data = await res.json();

            avgRatingEl.textContent = Number(data.averageRating).toFixed(1);
            avgRatingStarsEl.innerHTML = renderStarsHtml(data.averageRating);
            totalReviewsEl.textContent = `(${data.totalReviews} ${data.totalReviews === 1 ? 'review' : 'reviews'})`;

            if (data.canReview) {
                feedbackForm.style.display = 'block';
                feedbackOrderNotice.style.display = 'none';
            } else {
                feedbackForm.style.display = 'none';
                feedbackOrderNotice.style.display = 'block';
            }

            if (data.reviews.length === 0) {
                feedbackList.innerHTML = '<p class="loading-text">No reviews yet. Be the first to review this stall!</p>';
                return;
            }

            feedbackList.innerHTML = data.reviews.map(review => {
                const dateStr = new Date(review.created_at).toLocaleDateString('en-SG', {
                    day: 'numeric', month: 'short', year: 'numeric'
                });
                const ownerButtons = review.is_owner ? `
                    <div class="feedback-card-actions">
                        <button type="button" class="feedback-action-btn edit" data-id="${review.feedback_id}" data-rating="${review.rating}" data-comment="${escapeHtml(review.comment)}">
                            <i class="fa-solid fa-pen"></i> Edit
                        </button>
                        <button type="button" class="feedback-action-btn delete" data-id="${review.feedback_id}">
                            <i class="fa-solid fa-trash"></i> Delete
                        </button>
                    </div>
                ` : '';

                return `
                    <div class="feedback-card">
                        <div class="feedback-card-top">
                            <div>
                                <span class="feedback-author">${escapeHtml(review.username)}</span>
                                <span class="feedback-date">${dateStr}</span>
                            </div>
                            ${ownerButtons}
                        </div>
                        <div class="feedback-card-stars">${renderStarsHtml(review.rating)}</div>
                        <p class="feedback-comment">${escapeHtml(review.comment)}</p>
                    </div>
                `;
            }).join('');
        } catch (error) {
            console.error('Error loading feedback:', error);
            feedbackList.innerHTML = '<p class="loading-text">Unable to load reviews right now.</p>';
        }
    }

    feedbackForm.addEventListener('submit', async event => {
        event.preventDefault();

        const comment = feedbackComment.value.trim();
        if (selectedRating < 1 || selectedRating > 5) {
            setFeedbackStatus('Please select a star rating (1–5).', 'error');
            return;
        }
        if (!comment) {
            setFeedbackStatus('Please enter a comment.', 'error');
            return;
        }

        feedbackSubmitBtn.disabled = true;
        setFeedbackStatus('');

        try {
            const url = editingFeedbackId
                ? `/api/feedback/${editingFeedbackId}`
                : `/api/feedback/stall/${encodeURIComponent(stallId)}`;
            const method = editingFeedbackId ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ rating: selectedRating, comment }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Failed to save review');

            const wasEditing = Boolean(editingFeedbackId);
            resetFeedbackForm();
            setFeedbackStatus(wasEditing ? 'Review updated!' : 'Review submitted!', 'success');
            await loadFeedback();
        } catch (error) {
            setFeedbackStatus(error.message, 'error');
        } finally {
            feedbackSubmitBtn.disabled = false;
        }
    });

    feedbackList.addEventListener('click', async event => {
        const editBtn = event.target.closest('.feedback-action-btn.edit');
        if (editBtn) {
            editingFeedbackId = Number(editBtn.dataset.id);
            updateStarPicker(Number(editBtn.dataset.rating));
            feedbackComment.value = editBtn.dataset.comment;
            feedbackFormTitle.textContent = 'Edit Your Review';
            feedbackSubmitBtn.innerHTML = '<i class="fa-solid fa-check"></i> Save Changes';
            feedbackCancelBtn.style.display = 'inline-block';
            setFeedbackStatus('');
            feedbackForm.style.display = 'block';
            feedbackForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }

        const deleteBtn = event.target.closest('.feedback-action-btn.delete');
        if (deleteBtn) {
            if (!confirm('Delete this review?')) return;
            try {
                const res = await fetch(`/api/feedback/${deleteBtn.dataset.id}`, { method: 'DELETE' });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(data.error || 'Failed to delete review');
                if (editingFeedbackId === Number(deleteBtn.dataset.id)) resetFeedbackForm();
                setFeedbackStatus('Review deleted.', 'success');
                await loadFeedback();
            } catch (error) {
                setFeedbackStatus(error.message, 'error');
            }
        }
    });


    // Search bar

    searchInput.addEventListener('input', displayFoodItems);

    // Init

    function showPageError(title, text) {

        stallName.textContent = title;
        stallDescription.textContent = text;
        categoryList.innerHTML = '';
        menuCount.textContent = '0 items';

        showMessage(title, text);

    }

    async function init() {

        if (!stallId) {

            showPageError('No stall selected', 'Please go back and choose a food stall.');
            return;

        }

        try {

            // Load the food menu for this stall
            const menuResponse = await fetch(`/api/foodMenus/${encodeURIComponent(stallId)}`);

            if (!menuResponse.ok) {
                throw new Error('Failed to load food menu');
            }

            const menuData = await menuResponse.json();


            // Load all food categories
            const categoryResponse = await fetch('/api/foodMenus/foodCategories');

            if (!categoryResponse.ok) {
                throw new Error('Failed to load food categories');
            }

            const foodCategories = await categoryResponse.json();


            // Load the member's favourites (hearts in the popup)
            await loadFavouriteIds();


            // Display everything
            allFoodItems = menuData.foodItems;

            renderStall(menuData.stall);
            renderCategories(foodCategories);
            displayFoodItems();
            loadFeedback();

        } catch (error) {

            console.error('Error loading food menu:', error);

            showPageError('Unable to load menu', 'Please refresh the page to try again.');

        }

    }

    init();

});