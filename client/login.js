document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const submitButton = document.querySelector('.login-btn');
    const errorMessage = document.getElementById('error-message');
    const lockoutMessage = document.getElementById('lockout-message');
    const countdownSpan = document.getElementById('countdown');

    let timerInterval;

    const setLockout = (duration) => {
        const lockoutEndTime = Date.now() + (duration * 1000);
        localStorage.setItem('loginLockoutEndTime', lockoutEndTime);
        startCountdown(duration);
    };

    const startCountdown = (remainingSeconds) => {
        // Disable form
        usernameInput.disabled = true;
        passwordInput.disabled = true;
        submitButton.disabled = true;

        // Hide normal error and show lockout message
        errorMessage.style.display = 'none';
        lockoutMessage.style.display = 'block';
        countdownSpan.textContent = remainingSeconds;

        timerInterval = setInterval(() => {
            remainingSeconds--;
            countdownSpan.textContent = remainingSeconds;
            if (remainingSeconds <= 0) {
                clearLockout();
            }
        }, 1000);
    };

    const clearLockout = () => {
        clearInterval(timerInterval);
        localStorage.removeItem('loginLockoutEndTime');

        // Re-enable form
        usernameInput.disabled = false;
        passwordInput.disabled = false;
        submitButton.disabled = false;

        // Hide lockout message
        lockoutMessage.style.display = 'none';
    };

    // Check for existing lockout on page load
    const checkExistingLockout = () => {
        const lockoutEndTime = localStorage.getItem('loginLockoutEndTime');
        if (lockoutEndTime) {
            const remainingTime = lockoutEndTime - Date.now();
            if (remainingTime > 0) {
                startCountdown(Math.ceil(remainingTime / 1000));
            }
        }
    };

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const username = usernameInput.value;
        const password = passwordInput.value;

        // Clear previous messages
        errorMessage.style.display = 'none';

        try {
            const response = await fetch('/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ username, password }),
            });

            if (response.ok) {
                clearLockout();
                window.location.href = '/admin/admin.html';
                return;
            }

            if (response.status === 429) {
                const retryAfter = parseInt(response.headers.get('Retry-After'), 10);
                setLockout(retryAfter || 60); // Use header value or default to 60s
            } else {
                const data = await response.json();
                errorMessage.textContent = data.message || 'An error occurred during login.';
                errorMessage.style.display = 'block';
            }

        } catch (error) {
            console.error('Login request failed:', error);
            errorMessage.textContent = 'An error occurred during login.';
            errorMessage.style.display = 'block';
        }
    });

    // Initial check on page load
    checkExistingLockout();
});