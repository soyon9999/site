document.addEventListener('DOMContentLoaded', () => {
    const API_URL = '/api';

    const heroContainer = document.querySelector('.hero-container');
    const newThisWeekRow = document.getElementById('new-this-week-row');
    const tvWebSeriesGrid = document.getElementById('tv-web-series-grid');
    const mostPopularGrid = document.getElementById('most-popular-grid');
    const categoryGrid = document.getElementById('category-grid');

    const fetchMoviesBy = async (filter, limit = 100) => {
        try {
            const response = await fetch(`${API_URL}/movies/filter/${filter}?limit=${limit}`);
            if (!response.ok) {
                throw new Error(`Network response was not ok for filter: ${filter}`);
            }
            const data = await response.json();
            return data.movies || [];
        } catch (error) {
            console.error(`Failed to fetch movies for filter ${filter}:`, error);
            return [];
        }
    };
    
    const fetchCategories = async () => {
        try {
            const response = await fetch(`${API_URL}/categories`);
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            return await response.json();
        } catch (error) {
            console.error('Failed to fetch categories:', error);
            return [];
        }
    };

    const createBanner = (movie, index) => {
        const banner = document.createElement('section');
        banner.className = `hero-banner hero-banner-${index + 1}`;
        if (index === 0) {
            banner.classList.add('active', 'zoomed');
        }
        banner.style.setProperty('--bg-image', `url(${movie.posterUrl})`);

        banner.innerHTML = `
            <div class="overlay">
                <h1>${movie.title}</h1>
                <p>${movie.description}</p>
                <div class="rating">IMDB: ${movie.imdbRating}/10</div>
                <div class="stream"><span class="stream-highlight">${movie.streamCount}</span> Streams</div>
                <div class="buttons">
                    <button class="play-btn" onclick="location.href='down/down.html?id=${movie.id}'">Play</button>
                    <button class="trailer-btn">Watch Trailer</button>
                </div>
            </div>
        `;

        const trailerBtn = banner.querySelector('.trailer-btn');
        if (trailerBtn && movie.trailerUrl) {
            trailerBtn.addEventListener('click', (e) => {
                e.preventDefault();
                openModalWithYoutube(movie.trailerUrl);
            });
        }

        return banner;
    };

    const createMovieCard = (movie, cardClass, imageClass, showReleaseDate = true) => {
        const movieCard = document.createElement('div');
        movieCard.className = cardClass;
        const releaseDateHTML = showReleaseDate ? `<br><small>${new Date(movie.releaseDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</small>` : '';
        movieCard.innerHTML = `
            <a href="down/down.html?id=${movie.id}">
                <img class="${imageClass}" src="${movie.posterUrl}" alt="${movie.title}" loading="lazy" decoding="async">
                <p>${movie.title}${releaseDateHTML}</p>
            </a>
        `;
        return movieCard;
    };

    const populateSection = async (filter, limit, container, cardCreator, options = {}) => {
        let movies = await fetchMoviesBy(filter, limit);
        if (movies.length > 0) {
            if (options.sort) {
                movies.sort(options.sort);
            }
            movies.forEach((movie, index) => {
                if (options.isBanner) {
                    container.insertBefore(cardCreator(movie, index), container.lastElementChild.previousElementSibling);
                } else {
                    container.appendChild(cardCreator(movie));
                }
            });
            if (options.isBanner) {
                initializeCarousels();
            }
        }
    };

    const populateCategories = async (limit = 11) => {
        const categories = await fetchCategories();
        
        categories.slice(0, limit).forEach(category => {
            const categoryCard = document.createElement('div');
            categoryCard.className = 'category-card';
            categoryCard.innerHTML = `
                <a href="filter/filter.html?category=${encodeURIComponent(category.name)}">
                    <img class="category-image" src="${category.imageUrl}" alt="${category.name}" loading="lazy" decoding="async">
                    <span class="category-name">${category.name}</span>
                </a>
            `;
            categoryGrid.appendChild(categoryCard);
        });
    };
    
    const initializeEventListeners = () => {
        const tvWebSeriesSeeAllBtn = document.querySelector('.tv-web-series-section .see-all');
        if (tvWebSeriesSeeAllBtn) {
            tvWebSeriesSeeAllBtn.addEventListener('click', () => {
                window.location.href = 'filter/filter.html?filter=tv-web-series';
            });
        }

        const mostPopularSeeAllBtn = document.querySelector('.most-popular-section .see-all');
        if (mostPopularSeeAllBtn) {
            mostPopularSeeAllBtn.addEventListener('click', () => {
                window.location.href = 'filter/filter.html?filter=most-popular';
            });
        }
    };

    const initializeCarousels = () => {
        const leftArrow = document.querySelector('.left-arrow');
        const rightArrow = document.querySelector('.right-arrow');
        const banners = document.querySelectorAll('.hero-banner');
        let currentBannerIndex = 0;
        let autoChangeInterval;
        let restartTimeout;

        function showBanner(index) {
            banners.forEach((banner, i) => {
                banner.classList.remove('active', 'zoomed');
                if (i === index) {
                    banner.classList.add('active');
                }
            });
        }

        function nextBanner() {
            currentBannerIndex = (currentBannerIndex + 1) % banners.length;
            showBanner(currentBannerIndex);
            setTimeout(() => {
                if (banners[currentBannerIndex]) {
                    banners[currentBannerIndex].classList.add('zoomed');
                }
            }, 300);
        }

        function startAutoChange() {
            clearInterval(autoChangeInterval);
            autoChangeInterval = setInterval(nextBanner, 7000);
        }

        function handleManualChange() {
            clearInterval(autoChangeInterval);
            clearTimeout(restartTimeout);
            if (banners[currentBannerIndex]) {
                banners[currentBannerIndex].classList.remove('zoomed');
            }
            restartTimeout = setTimeout(() => {
                if (banners[currentBannerIndex]) {
                    banners[currentBannerIndex].classList.add('zoomed');
                }
                startAutoChange();
            }, 4000);
        }

        if (leftArrow && rightArrow && banners.length > 0) {
            leftArrow.addEventListener('click', () => {
                currentBannerIndex = (currentBannerIndex - 1 + banners.length) % banners.length;
                showBanner(currentBannerIndex);
                handleManualChange();
                leftArrow.classList.add('blink');
                setTimeout(() => leftArrow.classList.remove('blink'), 200);
            });

            rightArrow.addEventListener('click', () => {
                currentBannerIndex = (currentBannerIndex + 1) % banners.length;
                showBanner(currentBannerIndex);
                handleManualChange();
                rightArrow.classList.add('blink');
                setTimeout(() => rightArrow.classList.remove('blink'), 200);
            });

            showBanner(currentBannerIndex);
            startAutoChange();
        }

        // Other carousels
        const newThisWeekArrow = document.querySelector('.new-this-week-arrow');
        if (newThisWeekArrow && newThisWeekRow) {
            newThisWeekArrow.addEventListener('click', () => {
                newThisWeekRow.scrollBy({ left: 400, behavior: 'smooth' });
            });
            startAutoScroll(newThisWeekRow, 400, 3000); // Auto-scroll every 3 seconds (faster)
        }

        const categoryArrow = document.querySelector('.category-arrow');
        if (categoryArrow && categoryGrid) {
            categoryArrow.addEventListener('click', () => {
                categoryGrid.scrollBy({ left: 400, behavior: 'smooth' });
            });
            startAutoScroll(categoryGrid, 200, 4000); // Auto-scroll every 4 seconds (faster)
        }
    };

    function startAutoScroll(element, scrollAmount, intervalTime) {
        let scrollInterval;

        const scroll = () => {
            if (element.scrollLeft + element.clientWidth >= element.scrollWidth) {
                element.scrollTo({ left: 0, behavior: 'smooth' });
            } else {
                element.scrollBy({ left: scrollAmount, behavior: 'smooth' });
            }
        };

        scrollInterval = setInterval(scroll, intervalTime);

        // Optional: Pause auto-scroll on hover
        element.addEventListener('mouseenter', () => clearInterval(scrollInterval));
        element.addEventListener('mouseleave', () => scrollInterval = setInterval(scroll, intervalTime));
    }

    // Modal handling logic
    const modal = document.getElementById('video-modal');
    const closeBtn = document.querySelector('.close-button');
    const videoPlayer = document.getElementById('video-player');
    const localPlayerContainer = document.getElementById('local-player-container');
    const youtubePlayerContainer = document.getElementById('youtube-player-container');

    function openModal() {
        if(modal) modal.style.display = 'block';
    }

    function closeModal() {
        if(modal) modal.style.display = 'none';
        if(videoPlayer) videoPlayer.pause();
        if(youtubePlayerContainer) youtubePlayerContainer.innerHTML = ''; // Remove iframe to stop video
    }

    function openModalWithYoutube(trailerUrl) {
        if (localPlayerContainer) localPlayerContainer.style.display = 'none';
        if (youtubePlayerContainer) {
            youtubePlayerContainer.style.display = 'block';
            const iframe = document.createElement('iframe');
            iframe.setAttribute('width', '100%');
            iframe.setAttribute('height', '450');
            iframe.setAttribute('src', `${trailerUrl}?autoplay=1&controls=1`);
            iframe.setAttribute('frameborder', '0');
            iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture');
            iframe.setAttribute('allowfullscreen', '');
            youtubePlayerContainer.innerHTML = ''; // Clear previous iframe
            youtubePlayerContainer.appendChild(iframe);
        }
        openModal();
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', closeModal);
    }

    window.addEventListener('click', (e) => {
        if (e.target == modal) {
            closeModal();
        }
    });
    
    const fetchSettings = async () => {
        try {
            const response = await fetch(`${API_URL}/settings`);
            if (!response.ok) {
                throw new Error('Could not fetch settings, using defaults.');
            }
            return await response.json();
        } catch (error) {
            console.warn(error.message);
            // Return default values if settings can't be fetched
            return {
                heroBanner: 5,
                newThisWeek: 8,
                tvWebSeries: 6,
                mostPopular: 6,
                categories: 11
            };
        }
    };

    const initializeApp = async () => {
        const settings = await fetchSettings();

        populateSection('hero-banner', settings.heroBanner, heroContainer, createBanner, { isBanner: true });
        populateSection('new-this-week', settings.newThisWeek, newThisWeekRow, (movie) => createMovieCard(movie, 'card', '', false));
        populateSection('tv-web-series', settings.tvWebSeries, tvWebSeriesGrid, (movie) => createMovieCard(movie, 'tv-web-series-card', 'tv-web-series-image', true));
        populateSection('most-popular', settings.mostPopular, mostPopularGrid, (movie) => createMovieCard(movie, 'most-popular-card', 'most-popular-image', true), {
            sort: (a, b) => parseFloat(b.imdbRating) - parseFloat(a.imdbRating)
        });
        
        populateCategories(settings.categories);
        
        initializeEventListeners();
    };

    // Initial population
    initializeApp();
});