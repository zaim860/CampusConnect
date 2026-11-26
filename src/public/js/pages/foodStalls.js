document.addEventListener("DOMContentLoaded", () => {

    const foodCourtDropdown = document.getElementById("foodCourtSelect");
    const categoryList = document.getElementById("categoryList");
    const stallGrid = document.getElementById("stallGrid");
    const stallCount = document.getElementById("stallCount");
    const searchInput = document.getElementById("searchInput");

    // Store all stalls retrieved from the database
    let allStalls = [];

    // Store currently selected category
    let selectedCategory = "all";


    function showMessage(title, text) {

        stallGrid.innerHTML = `
            <div class="no-results">
                <h3>${title}</h3>
                <p>${text}</p>
            </div>
        `;

    }

    function showStallsLoading() {

        stallCount.textContent = 'Loading...';
        showMessage('Loading stalls...', 'Please wait a moment.');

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


    // Render Food Court

    function renderFoodCourts(foodCourts) {

        foodCourtDropdown.innerHTML = '';

        foodCourts.forEach(foodCourt => {

            const option = document.createElement('option');

            option.value = foodCourt.food_court_id;
            option.textContent = foodCourt.food_court_name;

            foodCourtDropdown.appendChild(option);

        });

    }


    // Render stall categories

    function renderStallCategories(categories) {

        categoryList.innerHTML = '';

        // Create All Categories button
        const allButton = document.createElement('button');

        allButton.className = 'category-btn active';
        allButton.textContent = 'All Categories';

        allButton.addEventListener('click', () => {

            selectCategory('all', allButton);

        });

        categoryList.appendChild(allButton);


        // Populate categories from database
        categories.forEach(category => {

            const categoryButton = document.createElement('button');

            categoryButton.className = 'category-btn';
            categoryButton.textContent = category.stall_category_name;

            categoryButton.addEventListener('click', () => {

                selectCategory(category.stall_category_name, categoryButton);

            });

            categoryList.appendChild(categoryButton);

        });

    }


    // Select Store Category

    function selectCategory(categoryName, selectedButton) {

        selectedCategory = categoryName;

        categoryList.querySelectorAll('.category-btn').forEach(button => {

            button.classList.remove('active');

        });

        selectedButton.classList.add('active');

        displayStalls();

    }


    // Load stalls for selected food court

    async function loadStalls(foodCourtId) {

        showStallsLoading();

        try {

            const response = await fetch(`/api/foodStalls/${foodCourtId}`);

            if (!response.ok) {
                throw new Error('Failed to load stalls');
            }

            allStalls = await response.json();

            displayStalls();

        } catch (error) {

            console.error('Error loading stalls:', error);

            allStalls = [];
            stallCount.textContent = '0 stalls';
            showMessage('Unable to load stalls', 'Please try again later.');

        }

    }


    // display and filter stalls

    function displayStalls() {

        const searchTerm = searchInput.value.trim().toLowerCase();

        // Filter by category and search text
        const filteredStalls = [];

        allStalls.forEach(stall => {

            const matchesCategory =
                selectedCategory === 'all' ||
                stall.stall_category_name === selectedCategory;

            const matchesSearch =
                searchTerm === '' ||
                (stall.stall_name || '').toLowerCase().includes(searchTerm) ||
                (stall.stall_description || '').toLowerCase().includes(searchTerm);

            if (matchesCategory && matchesSearch) {
                filteredStalls.push(stall);
            }

        });

        // Update stall count
        stallCount.textContent =
            filteredStalls.length +
            (filteredStalls.length === 1 ? ' stall' : ' stalls');


        // Display message if no stalls are found
        if (filteredStalls.length === 0) {

            if (searchTerm !== '') {
                showMessage('No stalls found', 'No stalls match your search.');
            } else if (selectedCategory !== 'all') {
                showMessage('No stalls found', 'There are no stalls available in this category.');
            } else {
                showMessage('No stalls found', 'There are no stalls in this food court yet.');
            }

            return;

        }


        stallGrid.innerHTML = '';

        // Display each stall
        filteredStalls.forEach(stall => {

            const stallCard = document.createElement('div');

            stallCard.className = 'stall-card';

            const openingTime = stall.opening_time
                ? stall.opening_time.substring(0, 5)
                : 'N/A';

            const closingTime = stall.closing_time
                ? stall.closing_time.substring(0, 5)
                : 'N/A';

            const totalReviews = Number(stall.total_reviews) || 0;
            const avgRating = Number(stall.average_rating) || 0;

            stallCard.innerHTML = `

                <img
                    src="${stall.stall_image || 'images/default-stall.jpg'}"
                    alt="${stall.stall_name}"
                >

                <div class="stall-details">

                    <h3>${stall.stall_name}</h3>

                    <div class="stall-rating">
                        <span class="stall-stars">${renderStarsHtml(avgRating)}</span>
                        <span class="stall-rating-text">
                            ${totalReviews > 0
                                ? `${avgRating.toFixed(1)} (${totalReviews})`
                                : 'No reviews yet'}
                        </span>
                    </div>

                    <p class="stall-description">
                        ${stall.stall_description || 'No description available.'}
                    </p>

                    <div class="stall-info">

                        <span>
                            🕒 ${openingTime} - ${closingTime}
                        </span>

                        <span>
                            📍 ${stall.stall_location || stall.food_court_name}
                        </span>

                    </div>

                    <div class="stall-footer">

                        <span class="rating">
                            ${stall.stall_category_name}
                        </span>

                        <button class="view-btn" data-stall-id="${stall.stall_id}">
                            View Menu →
                        </button>

                    </div>

                </div>

            `;

            stallGrid.appendChild(stallCard);

        });

    }


    // Food court dropdown

    foodCourtDropdown.addEventListener('change', () => {

        const selectedFoodCourt = foodCourtDropdown.value;

        if (selectedFoodCourt === '') {

            allStalls = [];
            displayStalls();
            return;

        }

        loadStalls(selectedFoodCourt);

    });


    // Search bar

    searchInput.addEventListener('input', displayStalls);


    // View menu button

    stallGrid.addEventListener('click', event => {

        const button = event.target.closest('.view-btn');

        if (!button) return;

        const stallId = button.dataset.stallId;

        window.location.href = `foodMenus.html?stallId=${encodeURIComponent(stallId)}`;

    });


    // Init

    async function init() {

        try {

            // Load food courts
            const foodCourtResponse = await fetch('/api/foodStalls');

            if (!foodCourtResponse.ok) {
                throw new Error('Failed to load food courts');
            }

            const foodCourts = await foodCourtResponse.json();


            // Load stall categories
            const categoryResponse = await fetch('/api/foodStalls/foodCategories');

            if (!categoryResponse.ok) {
                throw new Error('Failed to load food categories');
            }

            const categories = await categoryResponse.json();


            // Display categories and food courts
            renderStallCategories(categories);
            renderFoodCourts(foodCourts);

            if (foodCourts.length === 0) {

                foodCourtDropdown.innerHTML =
                    '<option value="">No food courts available</option>';

                stallCount.textContent = '0 stalls';
                showMessage('No food courts found', 'Please check back later.');

                return;

            }

            foodCourtDropdown.disabled = false;

            // Automatically load the first food court's stalls
            await loadStalls(foodCourtDropdown.value);

        } catch (error) {

            console.error('Error loading page data:', error);

            foodCourtDropdown.innerHTML =
                '<option value="">Unable to load food courts</option>';

            categoryList.innerHTML =
                '<p class="loading-text">Unable to load food categories.</p>';

            stallCount.textContent = '0 stalls';
            showMessage('Unable to load stalls', 'Please refresh the page to try again.');

        }

    }

    init();

});