/**
 * Handles Login and Register page forms, client-side validation, and JWT persistence.
 */
document.addEventListener('DOMContentLoaded', () => {
  const { AuthStorage, post } = window.TaskFlowAPI;

  // Redirect already-authenticated users straight to dashboard
  if (AuthStorage.getToken()) {
    window.location.href = 'dashboard.html';
    return;
  }

  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const demoFillBtn = document.getElementById('demoFillBtn');

  function showAlert(el, message, type = 'error') {
    if (!el) return;
    el.textContent = message;
    el.className = `alert show alert-${type}`;
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  if (demoFillBtn && loginForm) {
    demoFillBtn.addEventListener('click', () => {
      document.getElementById('email').value = 'alex@taskflow.io';
      document.getElementById('password').value = 'Password123!';
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const alertBox = document.getElementById('authAlert');
      const submitBtn = loginForm.querySelector('button[type="submit"]');
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;

      if (!isValidEmail(email)) {
        return showAlert(alertBox, 'Please enter a valid email address.');
      }
      if (!password) {
        return showAlert(alertBox, 'Please enter your password.');
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in...';

      try {
        const res = await post('/auth/login', { email, password });
        AuthStorage.setSession(res.token, res.user);
        showAlert(alertBox, 'Login successful! Redirecting to dashboard...', 'success');
        setTimeout(() => {
          window.location.href = 'dashboard.html';
        }, 450);
      } catch (err) {
        showAlert(alertBox, err.message);
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign In to TaskFlow';
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const alertBox = document.getElementById('authAlert');
      const submitBtn = registerForm.querySelector('button[type="submit"]');

      const name = document.getElementById('name').value.trim();
      const email = document.getElementById('email').value.trim();
      const role = document.getElementById('role').value;
      const password = document.getElementById('password').value;
      const confirmPassword = document.getElementById('confirmPassword').value;

      if (name.length < 2) {
        return showAlert(alertBox, 'Full name must be at least 2 characters.');
      }
      if (!isValidEmail(email)) {
        return showAlert(alertBox, 'Please enter a valid email address.');
      }
      if (password.length < 6) {
        return showAlert(alertBox, 'Password must be at least 6 characters long.');
      }
      if (password !== confirmPassword) {
        return showAlert(alertBox, 'Passwords do not match.');
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account...';

      try {
        const res = await post('/auth/register', { name, email, password, role });
        AuthStorage.setSession(res.token, res.user);
        showAlert(alertBox, 'Account created! Redirecting to dashboard...', 'success');
        setTimeout(() => {
          window.location.href = 'dashboard.html';
        }, 450);
      } catch (err) {
        showAlert(alertBox, err.message);
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Free Account';
      }
    });
  }
});
