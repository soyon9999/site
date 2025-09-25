window.addEventListener('load', () => {
    const API_URL = '/api';

    // Initialize Plyr player
    const player = new Plyr('#video-player', {
        captions: { active: true, update: true, language: 'en' },
        volume: 1, // Start with max volume
    });

    // Expose player for debugging
    window.player = player;

    // Add error logging to the player
    player.on('error', event => {
        console.error('--- Plyr Player Error ---');
        try {
            const error = event.detail.error;
            console.error('Error Code:', error.code, 'Error Message:', error.message);
            console.error('Media Source:', event.detail.plyr.source);
        } catch (e) {
            console.error('An unkown error occurred in the Plyr error handler:', e);
            console.error('Original Plyr event:', event);
        }
    });

    // --- Mobile Fullscreen Landscape ---
    player.on('enterfullscreen', () => {
        // Move indicators into the player container for fullscreen display
        const volumeIndicator = document.getElementById('volume-indicator');
        const brightnessIndicator = document.getElementById('brightness-indicator');
        if (volumeIndicator && brightnessIndicator && player.elements.container) {
            player.elements.container.appendChild(volumeIndicator);
            player.elements.container.appendChild(brightnessIndicator);
        }

        if (window.screen && screen.orientation && typeof screen.orientation.lock === 'function') {
            // On mobile (or small screens), lock to landscape
            if (window.innerWidth < 768) {
                screen.orientation.lock('landscape').catch(err => {
                    console.warn(`Could not lock screen orientation: ${err.message}`);
                });
            }
        }
    });

    player.on('exitfullscreen', () => {
        // Move indicators back to the modal content when exiting fullscreen
        const volumeIndicator = document.getElementById('volume-indicator');
        const brightnessIndicator = document.getElementById('brightness-indicator');
        const modalContent = document.querySelector('#video-modal .modal-content');
        if (volumeIndicator && brightnessIndicator && modalContent) {
            modalContent.appendChild(volumeIndicator);
            modalContent.appendChild(brightnessIndicator);
        }

        if (window.screen && screen.orientation && typeof screen.orientation.unlock === 'function') {
            // Unlock orientation when exiting fullscreen
            screen.orientation.unlock();
        }
    });

    // Function to get movie ID from URL
    const getMovieId = () => {
        const urlParams = new URLSearchParams(window.location.search);
        return urlParams.get('id');
    };

    // Subtitle Modal (for downloading)
    const subtitleModal = document.getElementById('subtitle-modal');
    const subtitleList = document.getElementById('subtitle-list');
    const subtitleCloseBtn = subtitleModal.querySelector('.close-button');

    const openSubtitleModal = (subtitles) => {
        subtitleList.innerHTML = '';
        if (subtitles && subtitles.length > 0) {
            subtitles.forEach(sub => {
                const a = document.createElement('a');
                a.href = `../${sub.url.replace('client/', '')}`;
                a.textContent = sub.lang;
                a.setAttribute('download', '');
                subtitleList.appendChild(a);
            });
            subtitleModal.style.display = 'block';
        }
    };

    const closeSubtitleModal = () => {
        subtitleModal.style.display = 'none';
    };

    if (subtitleCloseBtn) {
        subtitleCloseBtn.addEventListener('click', closeSubtitleModal);
    }

    // --- VIDEO PLAYBACK LOGIC ---

    // Simplified function to get a YouTube embed URL
    const getYoutubeEmbedUrl = (url) => {
        if (typeof url !== 'string') return null;

        let videoId = null;

        if (url.includes('youtube.com/watch')) {
            try {
                const urlParams = new URL(url).searchParams;
                videoId = urlParams.get('v');
            } catch (e) { /* Invalid URL format */ }
        } else if (url.includes('youtu.be/')) {
            videoId = url.split('youtu.be/')[1].split('?')[0];
        } else if (url.includes('youtube.com/embed/')) {
            videoId = url.split('embed/')[1].split('?')[0];
        }

        if (videoId) {
            return `https://www.youtube.com/embed/${videoId}`;
        }
        return null;
    };

    // Central function to decide which player to use
    const playVideo = (videoUrl, subtitles, title) => {
        console.log(`[Debug] playVideo called with URL: ${videoUrl}`);
        if (!videoUrl) {
            console.error("[Debug] playVideo failed: videoUrl is null or undefined.");
            return;
        }

        const youtubeEmbedUrl = getYoutubeEmbedUrl(videoUrl);

        if (youtubeEmbedUrl) {
            console.log(`[Debug] Identified YouTube URL. Embedding: ${youtubeEmbedUrl}`);
            openModalWithYoutube(youtubeEmbedUrl);
        } else {
            console.log(`[Debug] Identified Local/Direct URL. Playing with Plyr.`);
            openModalWithLocalVideo(videoUrl, subtitles, title);
        }
    };

    // Function to handle Plyr player for local or direct URLs
    function openModalWithLocalVideo(videoUrl, subtitles, title) {
        console.log('--- openModalWithLocalVideo ---');
        console.log('Received videoUrl:', videoUrl);

        if (!videoUrl) return;

        if (localPlayerContainer) localPlayerContainer.style.display = 'block';
        if (youtubePlayerContainer) youtubePlayerContainer.style.display = 'none';
        
        let tracks = [];
        if (subtitles && subtitles.length > 0) {
            tracks = subtitles.map(sub => ({
                kind: 'captions',
                label: sub.lang,
                srclang: sub.lang.substring(0, 2).toLowerCase(),
                src: `../${sub.url.replace('client/', '')}`,
                default: sub.lang.toLowerCase() === 'english'
            }));
        }

        let sourceUrl;
        if (videoUrl.startsWith('http')) {
            sourceUrl = videoUrl;
        } else {
            // Clean up path
            let cleanPath = videoUrl.replace('client/', '');
            // If it's just a filename, assume it's in the standard video directory
            if (!cleanPath.includes('/')) {
                cleanPath = `asset/video/${cleanPath}`;
            }
            // Make it relative to the root of the site
            sourceUrl = `/${cleanPath}`;
        }

        console.log(`[Debug] Setting player source to: ${sourceUrl}`);

        player.source = {
            type: 'video',
            title: title || 'Movie',
            sources: [{ src: sourceUrl, type: 'video/mp4' }],
            tracks: tracks
        };

        openVideoModal();
    }

    // Function to handle YouTube iframe embeds
    function openModalWithYoutube(embedUrl) {
        if (localPlayerContainer) localPlayerContainer.style.display = 'none';
        if (youtubePlayerContainer) {
            youtubePlayerContainer.style.display = 'block';
            const iframe = document.createElement('iframe');
            iframe.setAttribute('width', '100%');
            iframe.setAttribute('height', '450');
            iframe.setAttribute('src', `${embedUrl}?autoplay=1&controls=1`);
            iframe.setAttribute('frameborder', '0');
            iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture');
            iframe.setAttribute('allowfullscreen', '');
            youtubePlayerContainer.innerHTML = '';
            youtubePlayerContainer.appendChild(iframe);
        }
        openVideoModal();
    }

    // --- END OF VIDEO FUNCTIONS ---

    const populateSeasons = (seasons) => {
        const seasonsContainer = document.getElementById('seasons-container');
        if (!seasonsContainer || !seasons || seasons.length === 0) {
            if(seasonsContainer) seasonsContainer.style.display = 'none';
            return;
        }

        seasonsContainer.innerHTML = '<h2>Seasons</h2>';
        const seasonsList = document.createElement('div');
        seasonsList.className = 'seasons-list';

        seasons.forEach(season => {
            const seasonElement = document.createElement('div');
            seasonElement.className = 'season';
            
            const seasonTitle = document.createElement('h3');
            seasonTitle.className = 'season-title';
            seasonTitle.textContent = `Season ${season.season}`;
            seasonElement.appendChild(seasonTitle);

            const episodesList = document.createElement('ul');
            episodesList.className = 'episodes-list';

            season.episodes.forEach(episode => {
                const episodeItem = document.createElement('li');
                episodeItem.className = 'episode-item';
                
                let buttonsHTML = `<button class="watch-btn episode-watch-btn">Watch</button><a href="${episode.download_url}" class="watch-btn secondary" target="_blank">Download</a>`;

                if (episode.subtitles && episode.subtitles.length > 0) {
                    buttonsHTML += `<button class="watch-btn tertiary episode-subtitle-btn">Subtitles</button>`;
                }

                episodeItem.innerHTML = `<span class="episode-title">E${episode.episode}: ${episode.title}</span><div class="episode-buttons">${buttonsHTML}</div>`;
                episodesList.appendChild(episodeItem);

                const watchBtn = episodeItem.querySelector('.episode-watch-btn');
                if (watchBtn && episode.video_url) {
                    watchBtn.addEventListener('click', () => {
                        playVideo(episode.video_url, episode.subtitles, episode.title);
                    });
                } else if (watchBtn) {
                    watchBtn.disabled = true;
                }

                if (episode.subtitles && episode.subtitles.length > 0) {
                    const subtitleBtn = episodeItem.querySelector('.episode-subtitle-btn');
                    subtitleBtn.addEventListener('click', () => {
                        openSubtitleModal(episode.subtitles);
                    });
                }
            });

            seasonElement.appendChild(episodesList);
            seasonsList.appendChild(seasonElement);
        });

        seasonsContainer.appendChild(seasonsList);
    };

    const populateCast = (cast) => {
        const castGrid = document.querySelector('.cast-grid');
        if (!castGrid || !cast || cast.length === 0) {
            const castSection = document.querySelector('.top-cast-section');
            if(castSection) castSection.style.display = 'none';
            return;
        }

        castGrid.innerHTML = '';
        cast.forEach(member => {
            const castMember = document.createElement('div');
            castMember.className = 'cast-member';
            castMember.innerHTML = `<img src="../${member.imageUrl.replace('client/', '')}" alt="${member.name}" loading="lazy" decoding="async"><p class="cast-name">${member.name}</p><p class="cast-role">${member.role}</p>`;
            castGrid.appendChild(castMember);
        });
    };

    const populateMovieDetails = (movie) => {
        console.log('--- Movie Details Loaded ---');
        console.log('Movie Object:', movie);

        document.title = movie.details_title || movie.title;

        const moviePoster = document.querySelector('.movie-poster img');
        if (moviePoster) {
            moviePoster.src = `../${movie.details_poster_url.replace('client/', '')}`;
            moviePoster.alt = movie.details_title || movie.title;
        }

        const movieInfo = document.querySelector('.movie-info');
        if (movieInfo) {
            movieInfo.querySelector('h1').textContent = movie.details_title || movie.title;
            movieInfo.querySelector('.subtitle').textContent = movie.subtitle || '';
            movieInfo.querySelector('.tagline').textContent = movie.tagline || '';
            movieInfo.querySelector('.meta-info').textContent = movie.meta_info || '';
            movieInfo.querySelector('.description').textContent = movie.details_description || movie.description;

            const tagsContainer = movieInfo.querySelector('.tags');
            if (tagsContainer && movie.tags) {
                tagsContainer.innerHTML = '';
                movie.tags.forEach(tag => {
                    const tagElement = document.createElement('span');
                    tagElement.className = 'tag';
                    tagElement.textContent = tag;
                    tagsContainer.appendChild(tagElement);
                });
            }

            const statsContainer = movieInfo.querySelector('.stats');
            if (statsContainer) {
                statsContainer.innerHTML = `<p>Duration: ${movie.duration || 'N/A'}</p><p>Quality: ${movie.quality || 'N/A'}</p><p>IMDB: ${movie.imdbRating || 'N/A'}</p>`;
            }
        }

        const watchTrailerBtn = document.getElementById('watch-trailer-btn');
        if (watchTrailerBtn && movie.trailerUrl) {
            watchTrailerBtn.addEventListener('click', (e) => {
                e.preventDefault();
                openModalWithYoutube(movie.trailerUrl);
            });
        }

        const watchOnlineBtn = document.getElementById('watch-online-btn');
        const downloadBtn = document.querySelector('.watch-btn.secondary');
        const subtitleBtn = document.getElementById('subtitle-btn');

        if (movie.seasons && movie.seasons.length > 0) {
            if(watchOnlineBtn) watchOnlineBtn.classList.add('hidden');
            if(downloadBtn) downloadBtn.classList.add('hidden');
            if(subtitleBtn) subtitleBtn.classList.add('hidden');
            populateSeasons(movie.seasons);
        } else {
            if (watchOnlineBtn) {
                if (movie.video_url) {
                    watchOnlineBtn.classList.remove('hidden');
                    watchOnlineBtn.addEventListener('click', (e) => {
                        e.preventDefault();
                        playVideo(movie.video_url, movie.subtitles, movie.title);
                    });
                } else {
                    watchOnlineBtn.classList.add('hidden');
                }
            }
            
            if (downloadBtn) {
                if (movie.download_url) {
                    downloadBtn.classList.remove('hidden');
                    downloadBtn.href = movie.download_url;
                } else {
                    downloadBtn.classList.add('hidden');
                }
            }

            if (subtitleBtn) {
                if (movie.subtitles && movie.subtitles.length > 0) {
                    subtitleBtn.classList.remove('hidden');
                    subtitleBtn.addEventListener('click', (e) => {
                        e.preventDefault();
                        openSubtitleModal(movie.subtitles);
                    });
                } else {
                    subtitleBtn.classList.add('hidden');
                }
            }
        }

        populateCast(movie.cast);
    };

    const fetchMovieDetails = async (movieId) => {
        try {
            const response = await fetch(`${API_URL}/movies/${movieId}`);
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            const movie = await response.json();
            populateMovieDetails(movie);
        } catch (error) {
            console.error('Failed to fetch movie details:', error);
            const movieDetailsContainer = document.querySelector('.movie-details-container');
            if (movieDetailsContainer) {
                movieDetailsContainer.innerHTML = '<h1>Movie not found</h1>';
            }
        }
    };

    const videoModal = document.getElementById('video-modal');
    const videoCloseBtn = videoModal.querySelector('.close-button');
    const localPlayerContainer = document.getElementById('local-player-container');
    const youtubePlayerContainer = document.getElementById('youtube-player-container');

    function openVideoModal() {
        if(videoModal) videoModal.style.display = 'block';
    }

    function closeVideoModal() {
        if(videoModal) videoModal.style.display = 'none';
        player.stop();
        if(youtubePlayerContainer) youtubePlayerContainer.innerHTML = '';
    }

    if (videoCloseBtn) {
        videoCloseBtn.addEventListener('click', closeVideoModal);
    }

    window.addEventListener('click', (e) => {
        if (e.target == videoModal) {
            closeVideoModal();
        }
        if (e.target == subtitleModal) {
            closeSubtitleModal();
        }
    });

    const movieId = getMovieId();
    if (movieId) {
        fetchMovieDetails(movieId);
    } else {
        const movieDetailsContainer = document.querySelector('.movie-details-container');
        if (movieDetailsContainer) {
            movieDetailsContainer.innerHTML = '<h1>No movie ID provided</h1>';
        }
    }

    // --- Mobile Gesture Controls for Volume & Brightness ---
    const videoModalForGestures = document.getElementById('video-modal');
    let touchStartY = 0;
    let touchStartX = 0;
    let startVolume = 0;
    let startBrightness = 1;
    let indicatorTimeout;

    const getCurrentBrightness = () => {
        const videoElement = document.querySelector('#video-player');
        const filter = window.getComputedStyle(videoElement).getPropertyValue('filter');
        const match = /brightness\((\d+\.?\d*)\)/.exec(filter);
        return match ? parseFloat(match[1]) : 1;
    };

    videoModalForGestures.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            if (touchStartX > window.innerWidth / 2) {
                startVolume = player.volume;
            } else {
                startBrightness = getCurrentBrightness();
            }
        }
    }, { passive: true });

    videoModalForGestures.addEventListener('touchmove', (e) => {
        if (e.touches.length === 1) {
            e.preventDefault();
            const touchY = e.touches[0].clientY;
            const diffY = touchStartY - touchY;

            if (touchStartX > window.innerWidth / 2) {
                const volumeChange = diffY / 200;
                let newVolume = startVolume + volumeChange;
                newVolume = Math.max(0, Math.min(1, newVolume));
                player.volume = newVolume;

                const indicator = document.getElementById('volume-indicator');
                const bar = document.getElementById('volume-indicator-bar');
                if (indicator && bar) {
                    document.getElementById('brightness-indicator').style.display = 'none';
                    indicator.style.display = 'flex';
                    bar.style.width = `${newVolume * 100}%`;
                    clearTimeout(indicatorTimeout);
                    indicatorTimeout = setTimeout(() => {
                        indicator.style.display = 'none';
                    }, 1000);
                }
            } else {
                const brightnessChange = diffY / 200;
                let newBrightness = startBrightness + brightnessChange;
                newBrightness = Math.max(0.2, Math.min(2, newBrightness));
                document.querySelector('#video-player').style.filter = `brightness(${newBrightness})`;

                const indicator = document.getElementById('brightness-indicator');
                const bar = document.getElementById('brightness-indicator-bar');
                if (indicator && bar) {
                    document.getElementById('volume-indicator').style.display = 'none';
                    indicator.style.display = 'flex';
                    const brightnessPercent = ((newBrightness - 0.2) / (2 - 0.2)) * 100;
                    bar.style.width = `${brightnessPercent}%`;
                    clearTimeout(indicatorTimeout);
                    indicatorTimeout = setTimeout(() => {
                        indicator.style.display = 'none';
                    }, 1000);
                }
            }
        }
    }, { passive: false });
});
