document.addEventListener('DOMContentLoaded', () => {
    const movieGrid = document.querySelector('.movie-grid');
    const rightPanelCardList = document.querySelector('.right-panel-card-list');
    const paginationContainer = document.querySelector('.pagination-container');

    const fetchAndDisplayLatestUpdates = async () => {
        try {
            const response = await fetch('/api/movies');
            if (!response.ok) throw new Error('Network response was not ok');
            const movies = await response.json();
            populateLatestUpdates(movies);
        } catch (error) {
            console.error('Error fetching latest updates:', error);
        }
    };

    const populateLatestUpdates = (movies) => {
        if (!rightPanelCardList) return;
        rightPanelCardList.innerHTML = '';
        const latestMovies = movies.filter(movie => movie.populateLatest === 1);
        latestMovies.forEach(movie => {
            const cardLink = document.createElement('a');
            cardLink.href = `../down/down.html?id=${movie.id}`;
            cardLink.classList.add('right-panel-card-link');
            const imageUrl = movie.populateLatestImage ? `../${movie.populateLatestImage.replace('client/', '')}` : `../${movie.posterUrl.replace('client/', '')}`;
            cardLink.innerHTML = `
                <div class="right-panel-card">
                    <img src="${imageUrl}" alt="Movie Poster" loading="lazy" decoding="async">
                    <div class="right-panel-card-text">
                        <h4 class="card-title">${movie.title}</h4>
                        <p class="card-date">${new Date(movie.releaseDate).getFullYear()}</p>
                        <p class="card-rating"><i class="fas fa-star"></i> ${movie.imdbRating}</p>
                    </div>
                </div>
            `;
            rightPanelCardList.appendChild(cardLink);
        });
    };

    const populateMovieGrid = (movies) => {
        movieGrid.innerHTML = '';
        if (movies && movies.length > 0) {
            movies.forEach(movie => {
                const movieItem = document.createElement('div');
                movieItem.classList.add('movie-item');
                movieItem.innerHTML = `
                    <a href="../down/down.html?id=${movie.id}">
                        <div class="image-container">
                            <img src="../${movie.posterUrl.replace('client/', '')}" alt="${movie.title}" loading="lazy" decoding="async">
                        </div>
                        <p>${movie.title}<br><small>${new Date(movie.releaseDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</small></p>
                    </a>
                `;
                movieGrid.appendChild(movieItem);
            });
        } else {
            movieGrid.innerHTML = '<p>No movies found.</p>';
        }
    };

    const renderPagination = (totalPages, currentPage, loadPageFn) => {
        paginationContainer.innerHTML = '';
        if (totalPages <= 1) return;

        const createButton = (text, page, isDisabled = false, isActive = false) => {
            const button = document.createElement('button');
            button.textContent = text;
            button.classList.add('pagination-btn');
            if (isActive) button.classList.add('active');
            button.disabled = isDisabled;
            button.addEventListener('click', () => {
                if (!isDisabled) loadPageFn(page);
            });
            return button;
        };

        const createEllipsis = () => {
            const ellipsis = document.createElement('span');
            ellipsis.textContent = '...';
            ellipsis.classList.add('pagination-ellipsis');
            return ellipsis;
        };

        // Previous Button
        paginationContainer.appendChild(createButton('Prev', currentPage - 1, currentPage === 1));

        const pagesToShow = [];
        if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i++) {
                pagesToShow.push(i);
            }
        } else {
            pagesToShow.push(1);
            if (currentPage > 3) {
                pagesToShow.push('...');
            }
            let startPage = Math.max(2, currentPage - 1);
            let endPage = Math.min(totalPages - 1, currentPage + 1);

            if (currentPage <= 3) {
                startPage = 2;
                endPage = 4;
            }
            if (currentPage >= totalPages - 2) {
                startPage = totalPages - 3;
                endPage = totalPages - 1;
            }

            for (let i = startPage; i <= endPage; i++) {
                pagesToShow.push(i);
            }

            if (currentPage < totalPages - 2) {
                pagesToShow.push('...');
            }
            pagesToShow.push(totalPages);
        }

        pagesToShow.forEach(page => {
            if (page === '...') {
                paginationContainer.appendChild(createEllipsis());
            } else {
                paginationContainer.appendChild(createButton(page, page, false, page === currentPage));
            }
        });

        // Next Button
        paginationContainer.appendChild(createButton('Next', currentPage + 1, currentPage === totalPages));
    };

    const loadPage = async (page = 1) => {
        const urlParams = new URLSearchParams(window.location.search);
        const searchQuery = urlParams.get('search');
        const categoryQuery = urlParams.get('category');
        const typeQuery = urlParams.get('type');
        const filterQuery = urlParams.get('filter');
        const subCategoryQuery = urlParams.get('sub_category'); // Added sub_category

        let url = '';
        if (searchQuery) {
            url = `/api/search?q=${encodeURIComponent(searchQuery)}&page=${page}`;
        } else if (categoryQuery) {
            url = `/api/movies/category/${encodeURIComponent(categoryQuery)}?page=${page}`;
            if (subCategoryQuery) { // Added sub_category to URL
                url += `&sub_category=${encodeURIComponent(subCategoryQuery)}`;
            }
        } else if (typeQuery) {
            url = `/api/movies/type/${encodeURIComponent(typeQuery)}?page=${page}`;
        } else if (filterQuery === 'trending' || filterQuery === 'tv-web-series' || filterQuery === 'most-popular') {
            url = `/api/movies/filter/${encodeURIComponent(filterQuery)}?page=${page}`;
        }

        if (url) {
            try {
                const response = await fetch(url);
                if (!response.ok) throw new Error('Network response was not ok');
                const data = await response.json();
                populateMovieGrid(data.movies);
                renderPagination(data.totalPages, data.currentPage, loadPage);

                const newUrlParams = new URLSearchParams(window.location.search);
                newUrlParams.set('page', page);
                const newUrl = window.location.pathname + '?' + newUrlParams.toString();
                history.pushState({path: newUrl}, '', newUrl);
            } catch (error) {
                console.error('Error fetching movies:', error);
                movieGrid.innerHTML = '<p>Error loading movies.</p>';
            }
        }
    };

    // Initial Load
    if (movieGrid) {
        const urlParams = new URLSearchParams(window.location.search);
        const page = parseInt(urlParams.get('page'), 10) || 1;
        loadPage(page);
    }

    if (rightPanelCardList) {
        fetchAndDisplayLatestUpdates();
    }

    window.addEventListener('popstate', () => {
        const urlParams = new URLSearchParams(window.location.search);
        const page = parseInt(urlParams.get('page'), 10) || 1;
        loadPage(page);
    });
});