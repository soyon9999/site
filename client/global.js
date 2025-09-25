document.addEventListener('DOMContentLoaded', () => {
    const loader = document.getElementById('loader-overlay');

    // Hide loader when page is fully loaded
    const hideLoader = () => {
        if (loader) {
            loader.classList.add('hidden');
        }
    };

    // Show loader
    const showLoader = () => {
        if (loader) {
            loader.classList.remove('hidden');
        }
    };

    // Hide the loader once everything is loaded
    window.addEventListener('load', hideLoader);

    // Show the loader when the user tries to leave the page
    window.addEventListener('beforeunload', showLoader);
    
    // Handle bfcache
    window.addEventListener('pageshow', (event) => {
        if (event.persisted) {
            // Page was loaded from bfcache, hide the loader again
            // as it might have been shown by beforeunload
            hideLoader();
        }
    });
});