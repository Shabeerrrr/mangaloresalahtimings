const API_BASE = '/api/masjids';

let allMasjids = [];
let currentSearch = '';

// Load masjids on page load
document.addEventListener('DOMContentLoaded', () => {
    loadMasjids();
    setupMasjidSearch();
    ensurePhotoLightbox();
    
    // Form submission
    document.getElementById('masjidForm').addEventListener('submit', handleFormSubmit);
});

// Load all masjids
async function loadMasjids() {
    try {
        const response = await fetch(API_BASE);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const masjids = await response.json();
        console.log('Loaded masjids:', masjids);
        allMasjids = Array.isArray(masjids) ? masjids : [];
        renderMasjids();
    } catch (error) {
        console.error('Error loading masjids:', error);
        document.getElementById('masjidsList').innerHTML = 
            '<p class="error">Error loading masjids. Please refresh the page.</p>';
    }
}

function setupMasjidSearch() {
    const input = document.getElementById('masjidSearch');
    if (!input) return;

    input.addEventListener('input', () => {
        currentSearch = (input.value || '').trim().toLowerCase();
        renderMasjids();
    });
}

function renderMasjids() {
    const query = currentSearch;
    if (!query) {
        displayMasjids(allMasjids);
        return;
    }

    const filtered = allMasjids.filter(m => {
        const name = (m.name || '').toString().toLowerCase();
        const location = (m.location || '').toString().toLowerCase();
        const address = (m.address || '').toString().toLowerCase();
        return name.includes(query) || location.includes(query) || address.includes(query);
    });

    displayMasjids(filtered);
}

// Display masjids
function displayMasjids(masjids) {
    const container = document.getElementById('masjidsList');
    
    if (masjids.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>No masjids found</h3>
                <p>Try a different search.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = masjids.map(masjid => `
        <div class="masjid-card">
            <div class="masjid-name">${escapeHtml(masjid.name)}</div>
            <div class="masjid-location"> ${escapeHtml(masjid.location)}</div>
            ${masjid.address ? `<div class="masjid-address">${escapeHtml(masjid.address)}</div>` : ''}
            
            <div class="photos-section">
                <div class="photo-container">
                    <div class="photo-label">Azan & Jamath Timing:</div>
                    ${masjid.photo ? `
                        <img class="timing-photo" data-src="${masjid.photo}" src="${masjid.photo}" alt="Azan and Jamath timing" onerror="this.style.display='none'">
                    ` : `<div class="no-photo">No photo</div>`}
                    <div class="photo-actions">
                        <button type="button" class="btn-photo btn-change-photo" data-id="${masjid.id}">${masjid.photo ? 'Change Photo' : 'Add Photo'}</button>
                        ${masjid.photo ? `<button type="button" class="btn-photo btn-remove-photo" data-id="${masjid.id}">Remove Photo</button>` : ''}
                        <input type="file" accept="image/*" class="photo-input" data-id="${masjid.id}" style="display:none">
                    </div>
                    <button type="button" class="btn-delete-masjid" data-id="${masjid.id}">Remove Masjid</button>
                </div>
            </div>
        </div>
    `).join('');

    bindMasjidPhotoActions();
}

function bindMasjidPhotoActions() {
    document.querySelectorAll('.btn-change-photo').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.dataset.id;
            const input = document.querySelector(`.photo-input[data-id="${id}"]`);
            if (input) input.click();
        });
    });

    document.querySelectorAll('.photo-input').forEach(input => {
        input.addEventListener('change', async () => {
            const id = input.dataset.id;
            const file = input.files && input.files[0];
            if (!file) return;

            const formData = new FormData();
            formData.append('timingPhoto', file);

            try {
                const response = await fetch(`${API_BASE}/${encodeURIComponent(id)}`, {
                    method: 'PUT',
                    body: formData
                });

                let result;
                try {
                    result = await response.json();
                } catch (jsonError) {
                    throw new Error(`Server error: ${response.status} ${response.statusText}`);
                }

                if (response.ok) {
                    showMessage('Photo updated successfully!', 'success');
                    loadMasjids();
                } else {
                    showMessage(result.error || 'Error updating photo', 'error');
                }
            } catch (error) {
                console.error('Error:', error);
                showMessage(`Network error: ${error.message}. Please check if server is running.`, 'error');
            } finally {
                input.value = '';
            }
        });
    });

    document.querySelectorAll('.btn-remove-photo').forEach(btn => {
        btn.addEventListener('click', async () => {
            const id = btn.dataset.id;
            const ok = confirm('Remove photo for this masjid?');
            if (!ok) return;

            try {
                const response = await fetch(`${API_BASE}/${encodeURIComponent(id)}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ clearPhoto: true })
                });

                let result;
                try {
                    result = await response.json();
                } catch (jsonError) {
                    throw new Error(`Server error: ${response.status} ${response.statusText}`);
                }

                if (response.ok) {
                    showMessage('Photo removed successfully!', 'success');
                    loadMasjids();
                } else {
                    showMessage(result.error || 'Error removing photo', 'error');
                }
            } catch (error) {
                console.error('Error:', error);
                showMessage(`Network error: ${error.message}. Please check if server is running.`, 'error');
            }
        });
    });

    document.querySelectorAll('.btn-delete-masjid').forEach(btn => {
        btn.addEventListener('click', async () => {
            const id = btn.dataset.id;
            const ok = confirm('Remove this masjid from the list?');
            if (!ok) return;

            try {
                const response = await fetch(`${API_BASE}/${encodeURIComponent(id)}`, {
                    method: 'DELETE'
                });

                let result;
                try {
                    result = await response.json();
                } catch (jsonError) {
                    result = null;
                }

                if (response.ok) {
                    showMessage('Masjid removed successfully!', 'success');
                    loadMasjids();
                } else {
                    showMessage((result && result.error) || 'Error removing masjid', 'error');
                }
            } catch (error) {
                console.error('Error:', error);
                showMessage(`Network error: ${error.message}. Please check if server is running.`, 'error');
            }
        });
    });

    document.querySelectorAll('.timing-photo').forEach(img => {
        img.addEventListener('click', () => {
            const src = img.dataset.src || img.getAttribute('src');
            if (!src) return;
            openPhotoLightbox(src);
        });
    });
}

function ensurePhotoLightbox() {
    if (document.getElementById('photoLightbox')) return;

    const overlay = document.createElement('div');
    overlay.id = 'photoLightbox';
    overlay.className = 'photo-lightbox';
    overlay.innerHTML = `
        <div class="photo-lightbox-inner" role="dialog" aria-modal="true">
            <button type="button" class="photo-lightbox-close" aria-label="Close">×</button>
            <img class="photo-lightbox-img" alt="Masjid timing photo">
        </div>
    `;
    document.body.appendChild(overlay);

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closePhotoLightbox();
    });
    overlay.querySelector('.photo-lightbox-close')?.addEventListener('click', closePhotoLightbox);
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closePhotoLightbox();
    });
}

function openPhotoLightbox(src) {
    ensurePhotoLightbox();
    const overlay = document.getElementById('photoLightbox');
    if (!overlay) return;

    const img = overlay.querySelector('.photo-lightbox-img');
    if (img) img.src = src;
    overlay.classList.add('open');
}

function closePhotoLightbox() {
    const overlay = document.getElementById('photoLightbox');
    if (!overlay) return;
    overlay.classList.remove('open');
    const img = overlay.querySelector('.photo-lightbox-img');
    if (img) img.src = '';
}

// Handle form submission
async function handleFormSubmit(e) {
    e.preventDefault();
    
    const form = e.target;
    const formData = new FormData(form);
    
    // Debug: log form data
    console.log('Form data:', {
        name: formData.get('name'),
        location: formData.get('location'),
        address: formData.get('address'),
        timingPhoto: formData.get('timingPhoto')?.name || 'No file selected'
    });
    
    const submitButton = form.querySelector('button[type="submit"]');
    const originalText = submitButton.textContent;
    submitButton.disabled = true;
    submitButton.textContent = 'Adding...';

    try {
        const response = await fetch(API_BASE, {
            method: 'POST',
            body: formData
        });

        let result;
        try {
            result = await response.json();
        } catch (jsonError) {
            throw new Error(`Server error: ${response.status} ${response.statusText}`);
        }

        console.log('Server response:', result);

        if (response.ok) {
            showMessage('Masjid added successfully!', 'success');
            form.reset();
            setTimeout(() => {
                loadMasjids();
            }, 500);
        } else {
            showMessage(result.error || 'Error adding masjid', 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showMessage(`Network error: ${error.message}. Please check if server is running.`, 'error');
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = originalText;
    }
}

// Show message
function showMessage(message, type) {
    const existing = document.querySelector('.message');
    if (existing) existing.remove();

    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;
    
    const form = document.getElementById('masjidForm');
    form.parentNode.insertBefore(messageDiv, form);

    setTimeout(() => {
        messageDiv.remove();
    }, 5000);
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Auto-refresh every 30 seconds to see updates from others
setInterval(loadMasjids, 30000);