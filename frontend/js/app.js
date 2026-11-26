/**
 * Shared dashboard shell, route protection, notifications badge, toasts, and UI helpers.
 */
window.TaskFlowApp = (function () {
  const { AuthStorage, get } = window.TaskFlowAPI;

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getInitials(name) {
    if (!name) return '?';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function formatDate(dateStr) {
    if (!dateStr) return 'No date';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return 'Invalid date';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatDateInput(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return '';
    return d.toISOString().split('T')[0];
  }

  function formatDateTime(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  }

  function priorityBadge(priority) {
    const map = {
      Low: 'badge-low',
      Medium: 'badge-medium',
      High: 'badge-high',
      Urgent: 'badge-urgent'
    };
    return `<span class="badge ${map[priority] || 'badge-medium'}">${escapeHtml(priority || 'Medium')}</span>`;
  }

  function statusBadge(status) {
    const map = {
      'TO DO': 'badge-todo',
      'IN PROGRESS': 'badge-progress',
      COMPLETED: 'badge-completed'
    };
    return `<span class="badge ${map[status] || 'badge-todo'}">${escapeHtml(status || 'TO DO')}</span>`;
  }

  function showToast(message, type = 'info') {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <span>${escapeHtml(message)}</span>
      <button type="button" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:1rem;">&times;</button>
    `;
    toast.querySelector('button').addEventListener('click', () => toast.remove());
    container.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) toast.remove();
    }, 4500);
  }

  function updateNotificationBadges(count) {
    const badges = document.querySelectorAll('[data-notif-count]');
    badges.forEach((el) => {
      el.textContent = count > 99 ? '99+' : String(count);
      if (count > 0) {
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    });
  }

  async function refreshNotificationCount() {
    try {
      const res = await get('/notifications?unreadOnly=true');
      updateNotificationBadges(res.unreadCount || 0);
    } catch {
      // Ignore silent badge refresh errors
    }
  }

  function logout() {
    AuthStorage.clearSession();
    window.location.href = 'login.html';
  }

  async function initShell({ activePage, title, subtitle }) {
    const token = AuthStorage.getToken();
    let user = AuthStorage.getUser();

    if (!token) {
      window.location.href = 'login.html';
      return null;
    }

    // Verify token & keep user profile current
    try {
      const meRes = await get('/auth/me');
      if (meRes && meRes.user) {
        user = meRes.user;
        AuthStorage.setSession(token, user);
      }
    } catch {
      return null;
    }

    const navItems = [
      {
        id: 'dashboard',
        href: 'dashboard.html',
        label: 'Dashboard & Analytics',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>'
      },
      {
        id: 'projects',
        href: 'projects.html',
        label: 'Projects',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>'
      },
      {
        id: 'tasks',
        href: 'tasks.html',
        label: 'Kanban Board',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="14" rx="1"/></svg>'
      },
      {
        id: 'team',
        href: 'team.html',
        label: 'Team Members',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'
      },
      {
        id: 'notifications',
        href: 'notifications.html',
        label: 'Notifications',
        badge: true,
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>'
      }
    ];

    const sidebarMount = document.getElementById('sidebarMount');
    if (sidebarMount) {
      sidebarMount.innerHTML = `
        <div class="sidebar-overlay" id="sidebarOverlay"></div>
        <aside class="sidebar" id="appSidebar">
          <a href="dashboard.html" class="sidebar-brand">
            <img src="assets/logo.svg" alt="TaskFlow Logo" />
            <div class="sidebar-brand-text">
              <span class="sidebar-brand-name">TaskFlow</span>
              <span class="sidebar-brand-sub">Smart Workspace</span>
            </div>
          </a>
          <nav class="sidebar-nav">
            <div class="nav-section-label">Workspace</div>
            ${navItems
              .map(
                (item) => `
              <a href="${item.href}" class="nav-link ${activePage === item.id ? 'active' : ''}">
                ${item.icon}
                <span>${item.label}</span>
                ${item.badge ? '<span class="nav-badge hidden" data-notif-count>0</span>' : ''}
              </a>
            `
              )
              .join('')}
          </nav>
          <div class="sidebar-footer">
            <div class="sidebar-user">
              <div class="user-avatar">${escapeHtml(getInitials(user.name))}</div>
              <div class="sidebar-user-info">
                <div class="sidebar-user-name">${escapeHtml(user.name)}</div>
                <div class="sidebar-user-role">${escapeHtml(user.role)}</div>
              </div>
            </div>
            <button type="button" class="btn-logout" id="logoutBtn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                <polyline points="16 17 21 12 16 7"/>
                <line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
              Logout
            </button>
          </div>
        </aside>
      `;
    }

    const topbarMount = document.getElementById('topbarMount');
    if (topbarMount) {
      topbarMount.innerHTML = `
        <header class="topbar">
          <div class="topbar-left">
            <button type="button" class="mobile-menu-btn" id="mobileMenuBtn" aria-label="Toggle menu">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="3" y1="12" x2="21" y2="12"/>
                <line x1="3" y1="6" x2="21" y2="6"/>
                <line x1="3" y1="18" x2="21" y2="18"/>
              </svg>
            </button>
            <div class="page-title-wrap">
              <h1>${escapeHtml(title)}</h1>
              <p>${escapeHtml(subtitle || '')}</p>
            </div>
          </div>
          <div class="topbar-actions" id="topbarExtraActions">
            <a href="notifications.html" class="icon-btn" title="Notifications">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
              </svg>
              <span class="dot-badge hidden" data-notif-count>0</span>
            </a>
          </div>
        </header>
      `;
    }

    // Bind sidebar mobile drawer and logout
    const sidebar = document.getElementById('appSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const mobileBtn = document.getElementById('mobileMenuBtn');
    const logoutBtn = document.getElementById('logoutBtn');

    if (mobileBtn && sidebar && overlay) {
      mobileBtn.addEventListener('click', () => {
        sidebar.classList.toggle('open');
        overlay.classList.toggle('open');
      });
      overlay.addEventListener('click', () => {
        sidebar.classList.remove('open');
        overlay.classList.remove('open');
      });
    }

    if (logoutBtn) {
      logoutBtn.addEventListener('click', logout);
    }

    // Connect Socket.IO and listen for real-time notifications
    if (window.TaskFlowSocket) {
      const socket = window.TaskFlowSocket.connect();
      if (socket) {
        socket.on('notification', (notif) => {
          showToast(notif.message, 'info');
          refreshNotificationCount();
          document.dispatchEvent(new CustomEvent('taskflow:notification', { detail: notif }));
        });
      }
    }

    await refreshNotificationCount();
    return user;
  }

  return {
    initShell,
    escapeHtml,
    getInitials,
    formatDate,
    formatDateInput,
    formatDateTime,
    priorityBadge,
    statusBadge,
    showToast,
    refreshNotificationCount,
    updateNotificationBadges,
    logout
  };
})();
