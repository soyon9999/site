function initializeSidebar() {
    // Existing sidebar toggle logic
    const sidebar = document.querySelector('.sidebar');
    const mainContent = document.querySelector('.main-content');
    const menuToggle = document.getElementById('menu-toggle-sidebar');
    if (menuToggle && sidebar && mainContent) {
      menuToggle.addEventListener('click', () => {
        sidebar.classList.toggle('expanded');
        mainContent.classList.toggle('expanded');
      });
    }

    // Active icon logic
    const sidebarIcons = document.querySelectorAll('.sidebar-icon');
    const currentPath = window.location.pathname + window.location.search;

    sidebarIcons.forEach(icon => {
        icon.classList.remove('active');
        const link = icon.querySelector('a');
        if (link && link.getAttribute('href') === currentPath) {
            icon.classList.add('active');
        }
    });

    if (!document.querySelector('.sidebar-icon.active') && (window.location.pathname === '/' || window.location.pathname.endsWith('index.html'))) {
        const homeIcon = document.querySelector('.sidebar-icon a[href="/"]');
        if (homeIcon) homeIcon.closest('.sidebar-icon').classList.add('active');
    }

    if (window.location.search.includes('search=')) {
        sidebarIcons.forEach(icon => icon.classList.remove('active'));
        const searchContainer = document.querySelector('.search-container');
        if (searchContainer) searchContainer.classList.add('active');
    }

    // Mobile sidebar active link logic
    const mobileSidebarItems = document.querySelectorAll('#mobile-sidebar ul li');
    mobileSidebarItems.forEach(item => {
        item.classList.remove('active');
        const link = item.querySelector('a');
        if (link && link.getAttribute('href') === currentPath) {
            item.classList.add('active');
        }
    });

    if (!document.querySelector('#mobile-sidebar ul li.active') && (window.location.pathname === '/' || window.location.pathname.endsWith('index.html'))) {
        const homeLink = document.querySelector('#mobile-sidebar a[href="/"]');
        if (homeLink) homeLink.closest('li').classList.add('active');
    }

    // --- UNIFIED SEARCH LOGIC ---

    const desktopSearchInput = document.getElementById('sidebar-search-input');
    const desktopSuggestions = document.getElementById('desktop-search-suggestions');
    const mobileSearchInput = document.getElementById('mobile-search-input');
    const mobileSuggestions = document.getElementById('mobile-search-suggestions');

    const saveSearchQuery = (query) => {
        if (!query) return;
        let history = getSearchHistory();
        history.unshift(query);
        history = [...new Set(history)];
        if (history.length > 10) history.pop();
        localStorage.setItem('searchHistory', JSON.stringify(history));
    };
    
    const getSearchHistory = () => JSON.parse(localStorage.getItem('searchHistory')) || [];

    const removeSearchHistoryItem = (queryToRemove) => {
        let history = getSearchHistory();
        history = history.filter(item => item !== queryToRemove);
        localStorage.setItem('searchHistory', JSON.stringify(history));
    };

    const redirectToFilterPage = (query) => {
        if (query) {
            saveSearchQuery(query);
            window.location.href = `/filter/filter.html?search=${encodeURIComponent(query)}`;
        }
    };

    const displaySearchHistory = (suggestionsContainer) => {
        const history = getSearchHistory();
        suggestionsContainer.innerHTML = '';
        if (history.length > 0) {
            const header = document.createElement('div');
            header.className = 'suggestions-header';
            
            const headerText = document.createElement('span');
            headerText.textContent = 'Recent Searches';
            header.appendChild(headerText);

            const clearButton = document.createElement('button');
            clearButton.className = 'clear-history-btn';
            clearButton.textContent = 'Clear';
            clearButton.addEventListener('click', (e) => {
                e.stopPropagation();
                localStorage.removeItem('searchHistory');
                suggestionsContainer.style.display = 'none';
            });
            header.appendChild(clearButton);
            suggestionsContainer.appendChild(header);

            history.forEach(query => {
                const a = document.createElement('a');
                a.href = '#';
                a.className = 'history-item';
                a.addEventListener('click', (e) => {
                    e.preventDefault();
                    redirectToFilterPage(query);
                });

                const textSpan = document.createElement('span');
                textSpan.className = 'history-item-text';
                textSpan.innerHTML = `<i class="fas fa-history"></i> ${query}`;

                const deleteBtn = document.createElement('span');
                deleteBtn.className = 'delete-history-item';
                deleteBtn.innerHTML = '&times;'; // cross icon
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    removeSearchHistoryItem(query);
                    displaySearchHistory(suggestionsContainer); // Refresh the list
                });

                a.appendChild(textSpan);
                a.appendChild(deleteBtn);
                suggestionsContainer.appendChild(a);
            });
            suggestionsContainer.style.display = 'block';
        } else {
            suggestionsContainer.style.display = 'none';
        }
    };

    const handleApiSearch = async (query, suggestionsContainer) => {
        if (!query) {
            displaySearchHistory(suggestionsContainer);
            return;
        }

        try {
            const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
            if (!response.ok) throw new Error('Network response was not ok');
            const data = await response.json();
            const results = data.movies;
            
            suggestionsContainer.innerHTML = '';
            if (results && results.length > 0) {
                results.forEach(movie => {
                    const a = document.createElement('a');
                    a.href = `/down/down.html?id=${movie.id}`;
                    a.className = 'suggestion-item';
                    a.innerHTML = `<i class="fas fa-search"></i> ${movie.title}`;
                    suggestionsContainer.appendChild(a);
                });
                suggestionsContainer.style.display = 'block';
            } else {
                suggestionsContainer.style.display = 'none';
            }
        } catch (error) {
            console.error('Error fetching search results:', error);
            suggestionsContainer.style.display = 'none';
        }
    };

    const debounce = (func, delay) => {
        let timeoutId;
        return (...args) => {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => func.apply(this, args), delay);
        };
    };
    const debouncedApiSearch = debounce(handleApiSearch, 300);

    const setupSearchInput = (input, suggestionsContainer) => {
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') redirectToFilterPage(e.target.value.trim());
        });

        input.addEventListener('focus', () => {
            if (!input.value.trim()) {
                displaySearchHistory(suggestionsContainer);
            }
        });

        input.addEventListener('input', () => {
            debouncedApiSearch(input.value.trim(), suggestionsContainer);
        });
    };

    if (desktopSearchInput && desktopSuggestions) {
        setupSearchInput(desktopSearchInput, desktopSuggestions);
    }
    if (mobileSearchInput && mobileSuggestions) {
        setupSearchInput(mobileSearchInput, mobileSuggestions);
    }

    // Expand sidebar on search icon click
    const searchContainer = document.querySelector('.search-container');
    if (searchContainer && sidebar) {
        searchContainer.addEventListener('click', () => {
            if (!sidebar.classList.contains('expanded')) {
                sidebar.classList.add('expanded');
                mainContent.classList.add('expanded');
                setTimeout(() => desktopSearchInput.focus(), 150);
            }
        });
    }

    // Hide suggestions when clicking outside
    document.addEventListener('click', (e) => {
        if (desktopSuggestions && !e.target.closest('.search-container')) {
            desktopSuggestions.style.display = 'none';
        }
        if (mobileSuggestions && !e.target.closest('.mobile-search-container')) {
            mobileSuggestions.style.display = 'none';
        }
    });

    // --- END OF UNIFIED SEARCH LOGIC ---

    // --- NEW GENRE LOGIC ---
    const desktopGenreButton = document.querySelector('.genre-desktop');
    const desktopGenrePopup = document.getElementById('desktop-genre-popup');
    let hideGenreTimeout;

    const showGenrePopup = () => {
        clearTimeout(hideGenreTimeout);
        if (desktopGenrePopup) {
            desktopGenrePopup.classList.add('visible');
        }
    };

    const hideGenrePopup = () => {
        hideGenreTimeout = setTimeout(() => {
            const anySubmenu = document.querySelector('.submenu');
            if (desktopGenrePopup.matches(':hover') || (anySubmenu && anySubmenu.matches(':hover'))) {
                return;
            }
            desktopGenrePopup.classList.remove('visible');
            if (anySubmenu) {
                anySubmenu.classList.remove('visible');
                setTimeout(() => anySubmenu.remove(), 300);
            }
        }, 200);
    };

    if (desktopGenreButton && desktopGenrePopup) {
        desktopGenreButton.addEventListener('mouseenter', showGenrePopup);
        desktopGenreButton.addEventListener('mouseleave', hideGenrePopup);
        desktopGenrePopup.addEventListener('mouseenter', showGenrePopup);
        desktopGenrePopup.addEventListener('mouseleave', hideGenrePopup);
    }

    const populateGenrePopup = async () => {
        const desktopGenrePopup = document.getElementById('desktop-genre-popup');
        const mobileGenrePopup = document.getElementById('mobile-genre-popup');
        try {
                        const response = await fetch('/api/movies');
            if (!response.ok) throw new Error('Network response was not ok');
            const movies = await response.json();
            const allCategories = [...new Set(movies.flatMap(movie => movie.categories))].sort();
            const indianSubCategories = ["Hindi", "Telugu", "Tamil", "Kannada", "Malayalam", "Kolkata", "Punjab"];

            const populate = (popup, isMobile) => {
                if (!popup) return;
                popup.innerHTML = '';
                allCategories.forEach(category => {
                    const a = document.createElement('a');
                    a.href = `/filter/filter.html?category=${encodeURIComponent(category)}`;
                    a.textContent = category;

                    if (category === 'Indian') {
                        a.classList.add('has-submenu');
                        a.innerHTML += ' &raquo;';

                        if (isMobile) {
                            a.addEventListener('click', (e) => {
                                e.preventDefault();
                                const existingSubmenu = a.nextElementSibling;
                                if (existingSubmenu && existingSubmenu.classList.contains('submenu-mobile')) {
                                    existingSubmenu.remove();
                                } else {
                                    const submenu = document.createElement('div');
                                    submenu.classList.add('submenu-mobile');
                                    indianSubCategories.forEach(subCategory => {
                                        const subA = document.createElement('a');
                                        subA.href = `/filter/filter.html?category=Indian&sub_category=${encodeURIComponent(subCategory)}`;
                                        subA.textContent = subCategory;
                                        submenu.appendChild(subA);
                                    });
                                    a.after(submenu);
                                }
                            });
                        } else {
                            a.addEventListener('mouseenter', () => {
                                document.querySelector('.submenu')?.remove();
                                const submenu = document.createElement('div');
                                submenu.classList.add('genre-popup', 'submenu');
                                indianSubCategories.forEach(subCategory => {
                                    const subA = document.createElement('a');
                                    subA.href = `/filter/filter.html?category=Indian&sub_category=${encodeURIComponent(subCategory)}`;
                                    subA.textContent = subCategory;
                                    submenu.appendChild(subA);
                                });
                                document.body.appendChild(submenu);
                                const rect = a.getBoundingClientRect();
                                submenu.style.left = (rect.right + 20) + 'px';
                                let newTop = rect.top + (a.offsetHeight / 2) - (submenu.offsetHeight / 2);
                                newTop = Math.max(0, Math.min(newTop, window.innerHeight - submenu.offsetHeight));
                                submenu.style.top = newTop + 'px';
                                submenu.classList.add('visible');
                                submenu.addEventListener('mouseenter', () => clearTimeout(hideGenreTimeout));
                                submenu.addEventListener('mouseleave', hideGenrePopup);
                            });
                        }
                    } else if (!isMobile) {
                        a.addEventListener('mouseenter', () => document.querySelector('.submenu')?.remove());
                    }
                    popup.appendChild(a);
                });
            };

            populate(desktopGenrePopup, false);
            populate(mobileGenrePopup, true);

        } catch (error) {
            console.error('Error fetching genres:', error);
        }
    };

    populateGenrePopup();

    // Mobile sidebar logic
    const menuIcon = document.getElementById("menu-icon");
    const mobileSidebar = document.getElementById("mobile-sidebar");
    const sidebarOverlay = document.getElementById("sidebar-overlay");
    const mobileGenreBtn = document.getElementById("genre");
    const mobileGenrePopup = document.getElementById("mobile-genre-popup");

    if (menuIcon && mobileSidebar && sidebarOverlay) {
        menuIcon.addEventListener("click", () => {
            mobileSidebar.classList.toggle("open");
            sidebarOverlay.classList.toggle("visible");
            if (!mobileSidebar.classList.contains("open")) {
                mobileGenrePopup.classList.remove("visible");
            }
        });
        sidebarOverlay.addEventListener("click", () => {
            mobileSidebar.classList.remove("open");
            sidebarOverlay.classList.remove("visible");
            mobileGenrePopup.classList.remove("visible");
        });
    }
    if (mobileGenreBtn) {
        mobileGenreBtn.addEventListener("click", (e) => {
            e.preventDefault();
            mobileGenrePopup.classList.toggle("visible");
        });
    }
}
