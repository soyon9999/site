document.addEventListener('DOMContentLoaded', () => {
    // --- MAIN TAB HANDLING ---
    const mainTabs = document.querySelectorAll('.main-tab-link');
    const mainTabContents = document.querySelectorAll('.main-tab-content');

    mainTabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            e.preventDefault();
            const target = document.getElementById(tab.dataset.tab);

            mainTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            mainTabContents.forEach(c => c.classList.remove('active'));
            if (target) {
                target.classList.add('active');
            }
        });
    });

    const form = document.getElementById('add-movie-form');
    const movieListBody = document.getElementById('movie-list-body');
    const formTitle = document.getElementById('form-title');
    const submitBtn = document.getElementById('submit-btn');
    const cancelEditBtn = document.getElementById('cancel-edit-btn');
    const editMovieIdInput = document.getElementById('edit-movie-id');
    const paginationContainer = document.querySelector('.pagination-container');
    const logoutBtn = document.getElementById('logout-btn');

    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            try {
                const response = await fetch('/logout', {
                    method: 'POST',
                });

                if (response.ok) {
                    window.location.href = '/login.html';
                } else {
                    alert('Logout failed.');
                }
            } catch (error) {
                console.error('Logout request failed:', error);
                alert('An error occurred during logout.');
            }
        });
    }

    const API_URL = '/api/movies';

    // --- TAB HANDLING ---
    const tabs = document.querySelectorAll('.tab-link');
    const tabContents = document.querySelectorAll('.tab-content');

    tabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            e.preventDefault();
            const target = document.getElementById(tab.dataset.tab);

            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            tabContents.forEach(c => c.classList.remove('active'));
            if (target) {
                target.classList.add('active');
            }
        });
    });

    // --- PAGINATION RENDERING ---
    const renderPagination = (totalPages, currentPage) => {
        paginationContainer.innerHTML = '';
        if (totalPages <= 1) return;

        const createButton = (text, page, isDisabled = false, isActive = false) => {
            const button = document.createElement('button');
            button.textContent = text;
            button.classList.add('pagination-btn'); // Use a generic class
            if (isActive) button.classList.add('active');
            button.disabled = isDisabled;
            button.addEventListener('click', () => {
                if (!isDisabled) fetchAndDisplayMovies(page);
            });
            return button;
        };

        paginationContainer.appendChild(createButton('Prev', currentPage - 1, currentPage === 1));

        // Simplified pagination links for admin panel
        for (let i = 1; i <= totalPages; i++) {
            paginationContainer.appendChild(createButton(i, i, false, i === currentPage));
        }

        paginationContainer.appendChild(createButton('Next', currentPage + 1, currentPage === totalPages));
    };

    // --- DATA FETCHING AND RENDERING ---
    const fetchAndDisplayMovies = async (page = 1) => {
        try {
            const response = await fetch(`${API_URL}?page=${page}&limit=100`);
            if (!response.ok) throw new Error('Failed to fetch movies.');
            const data = await response.json();
            
            movieListBody.innerHTML = ''; // Clear existing list
            data.movies.forEach(movie => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${movie.id}</td>
                    <td>${movie.title}</td>
                    <td>${movie.type}</td>
                    <td>${movie.releaseDate}</td>
                    <td>
                        <button class="edit-btn" data-id="${movie.id}">Edit</button>
                        <button class="delete-btn" data-id="${movie.id}">Delete</button>
                    </td>
                `;
                movieListBody.appendChild(row);
            });

            renderPagination(data.totalPages, data.currentPage);

        } catch (error) {
            console.error('Error fetching movies:', error);
            movieListBody.innerHTML = '<tr><td colspan="5">Error loading movies.</td></tr>';
        }
    };

    // --- FORM HANDLING ---

    const resetForm = () => {
        form.reset();
        editMovieIdInput.value = '';
        formTitle.textContent = 'Add New Movie';
        submitBtn.textContent = 'Add Movie';
        cancelEditBtn.style.display = 'none';
        if (tabs.length > 0) {
            tabs[0].click();
        }
    };

    const populateFormForEdit = async (movieId) => {
        try {
            const response = await fetch(`${API_URL}/${movieId}`);
            if (!response.ok) throw new Error('Failed to fetch movie details.');
            const movie = await response.json();

            for (const key in movie) {
                const input = form.elements[key];
                if (input) {
                    if (input.type === 'date' && movie[key]) {
                        input.value = movie[key].split('T')[0];
                    } else if (input.type === 'checkbox') {
                        input.checked = !!movie[key];
                    } else if (Array.isArray(movie[key]) && !['cast', 'seasons', 'subtitles'].includes(key)) {
                        input.value = movie[key].join(', ');
                    } else if (typeof movie[key] === 'object' && movie[key] !== null) {
                        input.value = JSON.stringify(movie[key], null, 2);
                    } else {
                        input.value = movie[key];
                    }
                }
            }

            editMovieIdInput.value = movieId;
            formTitle.textContent = `Editing Movie: ${movie.title}`;
            submitBtn.textContent = 'Update Movie';
            cancelEditBtn.style.display = 'block';
            window.scrollTo(0, form.offsetTop);
            if (tabs.length > 0) {
                tabs[0].click();
            }

        } catch (error) {
            console.error('Error populating form:', error);
            alert('Could not load movie data for editing.');
        }
    };

    // --- EVENT LISTENERS ---

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const formData = new FormData(form);
        const movieData = {};
        const editId = editMovieIdInput.value;

        for (const [key, value] of formData.entries()) {
            if (key === 'edit-movie-id') continue;

            if (['categories', 'sub_category', 'sections', 'tags'].includes(key)) {
                movieData[key] = value.split(',').map(item => item.trim()).filter(item => item);
            } else if (['cast', 'seasons', 'subtitles'].includes(key)) {
                try {
                    movieData[key] = value ? JSON.parse(value) : (key === 'seasons' ? null : []);
                } catch (error) {
                    alert(`Invalid JSON format for ${key}: ${error.message}`);
                    return;
                }
            } else {
                movieData[key] = value;
            }
        }
        movieData.populateLatest = form.querySelector('#populateLatest').checked ? 1 : 0;

        ['cast', 'seasons', 'subtitles', 'categories', 'sub_category', 'sections', 'tags'].forEach(key => {
            if (!movieData[key]) {
                movieData[key] = (key === 'seasons') ? null : [];
            }
        });

        try {
            const method = editId ? 'PUT' : 'POST';
            const url = editId ? `${API_URL}/${editId}` : API_URL;

            const response = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(movieData),
            });

            const result = await response.json();

            if (response.ok) {
                alert(`Movie ${editId ? 'updated' : 'added'} successfully!`);
                resetForm();
                fetchAndDisplayMovies(1); // Refresh the list to the first page
            } else {
                let errorMessage = `Error: ${result.error}`;
                if (result.details) {
                    errorMessage += '\n\nDetails:\n' + result.details.map(d => `- ${d.field}: ${d.message}`).join('\n');
                }
                alert(errorMessage);
            }
        } catch (error) {
            console.error('Failed to submit form:', error);
            alert('An error occurred. Check the console for details.');
        }
    });

    cancelEditBtn.addEventListener('click', resetForm);

    movieListBody.addEventListener('click', async (e) => {
        const target = e.target;
        const id = target.dataset.id;

        if (target.classList.contains('edit-btn')) {
            populateFormForEdit(id);
        }

        if (target.classList.contains('delete-btn')) {
            if (confirm(`Are you sure you want to delete movie with ID ${id}?`)) {
                try {
                    const response = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
                    if (response.ok) {
                        alert('Movie deleted successfully.');
                        fetchAndDisplayMovies(1); // Refresh the list to the first page
                    } else {
                        const result = await response.json();
                        alert(`Error deleting movie: ${result.error}`);
                    }
                } catch (error) {
                    console.error('Error deleting movie:', error);
                    alert('An error occurred while deleting the movie.');
                }
            }
        }
    });

    // --- AUTO LOGOUT ON TAB/BROWSER CLOSE ---
    window.addEventListener('unload', () => {
        navigator.sendBeacon('/logout', JSON.stringify({}));
    });

    // --- INITIAL LOAD ---
    fetchAndDisplayMovies(1); // Load the first page initially
    if (tabs.length > 0) {
        tabs[0].click();
    }

    // --- CATEGORY MANAGEMENT ---
    const categoryForm = document.getElementById('category-form');
    const categoryListBody = document.getElementById('category-list-body');
    const categoryFormTitle = document.getElementById('category-form-title');
    const editCategoryIdInput = document.getElementById('edit-category-id');
    const cancelCategoryEditBtn = document.getElementById('cancel-category-edit-btn');
    const CATEGORY_API_URL = '/api/admin/categories';

    const resetCategoryForm = () => {
        categoryForm.reset();
        editCategoryIdInput.value = '';
        categoryFormTitle.textContent = 'Add New Category';
        cancelCategoryEditBtn.style.display = 'none';
    };

    const fetchAndDisplayCategories = async () => {
        try {
            const response = await fetch(CATEGORY_API_URL);
            if (!response.ok) throw new Error('Failed to fetch categories.');
            const categories = await response.json();
            
            categoryListBody.innerHTML = ''; // Clear existing list
            categories.forEach(cat => {
                const row = document.createElement('tr');
                row.dataset.id = cat.id;
                row.dataset.name = cat.name;
                row.dataset.imageUrl = cat.imageUrl;
                row.innerHTML = `
                    <td>${cat.id}</td>
                    <td>${cat.name}</td>
                    <td>${cat.imageUrl}</td>
                    <td>
                        <button class="edit-cat-btn">Edit</button>
                        <button class="delete-cat-btn">Delete</button>
                    </td>
                `;
                categoryListBody.appendChild(row);
            });
        } catch (error) {
            console.error('Error fetching categories:', error);
            categoryListBody.innerHTML = '<tr><td colspan="4">Error loading categories.</td></tr>';
        }
    };

    const populateCategoryFormForEdit = (category) => {
        editCategoryIdInput.value = category.id;
        categoryForm.elements.name.value = category.name;
        categoryForm.elements.imageUrl.value = category.imageUrl;
        categoryFormTitle.textContent = `Editing Category: ${category.name}`;
        cancelCategoryEditBtn.style.display = 'block';
        categoryForm.scrollIntoView({ behavior: 'smooth' });
    };

    categoryForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = categoryForm.elements.name.value;
        const imageUrl = categoryForm.elements.imageUrl.value;
        const editId = editCategoryIdInput.value;

        const method = editId ? 'PUT' : 'POST';
        const url = editId ? `${CATEGORY_API_URL}/${editId}` : CATEGORY_API_URL;

        try {
            const response = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, imageUrl }),
            });

            if (response.ok) {
                alert(`Category ${editId ? 'updated' : 'added'} successfully!`);
                resetCategoryForm();
                fetchAndDisplayCategories();
            } else {
                const result = await response.json();
                alert(`Error: ${result.error}`);
            }
        } catch (error) {
            console.error('Failed to save category:', error);
            alert('An error occurred while saving the category.');
        }
    });

    cancelCategoryEditBtn.addEventListener('click', resetCategoryForm);

    categoryListBody.addEventListener('click', async (e) => {
        const target = e.target;
        const row = target.closest('tr');
        if (!row) return;

        const id = row.dataset.id;

        if (target.classList.contains('edit-cat-btn')) {
            const category = {
                id: id,
                name: row.dataset.name,
                imageUrl: row.dataset.imageUrl
            };
            populateCategoryFormForEdit(category);
        }

        if (target.classList.contains('delete-cat-btn')) {
            if (confirm(`Are you sure you want to delete category with ID ${id}?`)) {
                try {
                    const response = await fetch(`${CATEGORY_API_URL}/${id}`, { method: 'DELETE' });
                    if (response.ok) {
                        alert('Category deleted successfully.');
                        fetchAndDisplayCategories();
                    } else {
                        const result = await response.json();
                        alert(`Error deleting category: ${result.error}`);
                    }
                } catch (error) {
                    console.error('Error deleting category:', error);
                    alert('An error occurred while deleting the category.');
                }
            }
        }
    });

    // Initial Load for Categories
    fetchAndDisplayCategories();

    // --- SETTINGS MANAGEMENT ---
    const settingsForm = document.getElementById('settings-form');
    const SETTINGS_API_URL = '/api/settings';
    const ADMIN_SETTINGS_API_URL = '/api/admin/settings';

    const fetchAndDisplaySettings = async () => {
        try {
            const response = await fetch(SETTINGS_API_URL);
            if (!response.ok) throw new Error('Failed to fetch settings.');
            const settings = await response.json();
            
            for (const key in settings) {
                const input = settingsForm.elements[key];
                if (input) {
                    input.value = settings[key];
                }
            }
        } catch (error) {
            console.error('Error fetching settings:', error);
            alert('Could not load site settings.');
        }
    };

    settingsForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(settingsForm);
        const newSettings = {};
        for (const [key, value] of formData.entries()) {
            newSettings[key] = parseInt(value, 10);
        }

        try {
            const response = await fetch(ADMIN_SETTINGS_API_URL, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newSettings),
            });

            if (response.ok) {
                alert('Settings updated successfully!');
                fetchAndDisplaySettings();
            } else {
                const result = await response.json();
                alert(`Error: ${result.error}`);
            }
        } catch (error) {
            console.error('Failed to save settings:', error);
            alert('An error occurred while saving settings.');
        }
    });

    // Initial Load for Settings
    fetchAndDisplaySettings();
});
