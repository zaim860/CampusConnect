document.addEventListener("DOMContentLoaded", () => {
    const myFeedbackList = document.getElementById("myFeedbackList");
    const editForm = document.getElementById("editFeedbackForm");
    const editStallTitle = document.getElementById("editStallTitle");
    const starPicker = document.getElementById("starPicker");
    const starPickerLabel = document.getElementById("starPickerLabel");
    const editComment = document.getElementById("editComment");
    const editStatus = document.getElementById("editStatus");
    const saveEditBtn = document.getElementById("saveEditBtn");
    const cancelEditBtn = document.getElementById("cancelEditBtn");

    let editingFeedbackId = null;
    let selectedRating = 0;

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
            const active = Number(btn.dataset.value) <= value;
            btn.classList.toggle('active', active);
            btn.innerHTML = active
                ? '<i class="fa-solid fa-star"></i>'
                : '<i class="fa-regular fa-star"></i>';
        });
        starPickerLabel.textContent = value ? `${value} / 5 stars` : 'Select a rating';
    }

    starPicker.addEventListener('click', event => {
        const btn = event.target.closest('.star-btn');
        if (btn) updateStarPicker(Number(btn.dataset.value));
    });

    cancelEditBtn.addEventListener('click', () => {
        editingFeedbackId = null;
        editForm.style.display = 'none';
        editStatus.textContent = '';
    });

    async function loadMyFeedback() {
        try {
            const res = await fetch('/api/feedback/my');
            if (!res.ok) throw new Error('Failed to load your reviews');
            const reviews = await res.json();

            if (reviews.length === 0) {
                myFeedbackList.innerHTML = '<p class="loading-text">You have not submitted any reviews yet.</p>';
                return;
            }

            myFeedbackList.innerHTML = reviews.map(review => {
                const dateStr = new Date(review.created_at).toLocaleDateString('en-SG', {
                    day: 'numeric', month: 'short', year: 'numeric'
                });
                return `
                    <div class="feedback-card">
                        <div class="feedback-card-top">
                            <div>
                                <a href="/foodMenus.html?stallId=${review.stall_id}" class="feedback-author" style="text-decoration: none;">
                                    <i class="fa-solid fa-store"></i> ${escapeHtml(review.stall_name)}
                                </a>
                                <span class="feedback-date">${dateStr}</span>
                            </div>
                            <div class="feedback-card-actions">
                                <button type="button" class="feedback-action-btn edit"
                                    data-id="${review.feedback_id}"
                                    data-stall="${escapeHtml(review.stall_name)}"
                                    data-rating="${review.rating}"
                                    data-comment="${escapeHtml(review.comment)}">
                                    <i class="fa-solid fa-pen"></i> Edit
                                </button>
                                <button type="button" class="feedback-action-btn delete" data-id="${review.feedback_id}">
                                    <i class="fa-solid fa-trash"></i> Delete
                                </button>
                            </div>
                        </div>
                        <div class="feedback-card-stars">${renderStarsHtml(review.rating)}</div>
                        <p class="feedback-comment">${escapeHtml(review.comment)}</p>
                    </div>
                `;
            }).join('');
        } catch (error) {
            console.error(error);
            myFeedbackList.innerHTML = '<p class="loading-text">Unable to load your reviews.</p>';
        }
    }

    myFeedbackList.addEventListener('click', async event => {
        const editBtn = event.target.closest('.feedback-action-btn.edit');
        if (editBtn) {
            editingFeedbackId = Number(editBtn.dataset.id);
            editStallTitle.textContent = `Edit Review for ${editBtn.dataset.stall}`;
            updateStarPicker(Number(editBtn.dataset.rating));
            editComment.value = editBtn.dataset.comment;
            editStatus.textContent = '';
            editForm.style.display = 'block';
            editForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }

        const deleteBtn = event.target.closest('.feedback-action-btn.delete');
        if (deleteBtn) {
            if (!confirm('Delete this review?')) return;
            const res = await fetch(`/api/feedback/${deleteBtn.dataset.id}`, { method: 'DELETE' });
            if (res.ok) {
                if (editingFeedbackId === Number(deleteBtn.dataset.id)) {
                    editingFeedbackId = null;
                    editForm.style.display = 'none';
                }
                loadMyFeedback();
            }
        }
    });

    editForm.addEventListener('submit', async event => {
        event.preventDefault();
        if (!editingFeedbackId) return;

        const comment = editComment.value.trim();
        if (selectedRating < 1 || selectedRating > 5 || !comment) {
            editStatus.textContent = 'Please provide a rating (1–5) and comment.';
            editStatus.className = 'feedback-status error';
            return;
        }

        saveEditBtn.disabled = true;
        try {
            const res = await fetch(`/api/feedback/${editingFeedbackId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ rating: selectedRating, comment }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Failed to update review');

            editingFeedbackId = null;
            editForm.style.display = 'none';
            await loadMyFeedback();
        } catch (error) {
            editStatus.textContent = error.message;
            editStatus.className = 'feedback-status error';
        } finally {
            saveEditBtn.disabled = false;
        }
    });

    loadMyFeedback();
});