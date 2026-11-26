/**
 * Landing page interactivity: dynamically updates CTA buttons if user is already logged in.
 */
document.addEventListener('DOMContentLoaded', () => {
  const token = window.TaskFlowAPI && window.TaskFlowAPI.AuthStorage.getToken();
  const navAuth = document.getElementById('landingNavAuth');

  if (token && navAuth) {
    navAuth.innerHTML = `
      <a href="dashboard.html" class="btn btn-primary">Open Dashboard</a>
    `;
  }
});
