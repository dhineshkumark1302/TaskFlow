document.addEventListener('DOMContentLoaded', async () => {
  const { get, put } = window.TaskFlowAPI;
  const { initShell, escapeHtml, formatDateTime, updateNotificationBadges, showToast } = window.TaskFlowApp;

  const user = await initShell({
    activePage: 'notifications',
    title: 'Notifications',
    subtitle: 'Real-time task assignments, completions, comments, and deadline alerts'
  });
  if (!user) return;

  let unreadOnly = false;
  let notifications = [];

  const listEl = document.getElementById('notificationsList');
  const filterAllBtn = document.getElementById('filterAllBtn');
  const filterUnreadBtn = document.getElementById('filterUnreadBtn');
  const markAllReadBtn = document.getElementById('markAllReadBtn');

  function typeBadge(type) {
    const labels = {
      task_assigned: { text: 'Task Assigned', cls: 'badge-medium' },
      task_completed: { text: 'Task Completed', cls: 'badge-completed' },
      deadline_reminder: { text: 'Deadline Reminder', cls: 'badge-urgent' },
      project_update: { text: 'Project Update', cls: 'badge-progress' },
      comment_added: { text: 'Comment', cls: 'badge-low' }
    };
    const cfg = labels[type] || { text: 'Update', cls: 'badge-low' };
    return `<span class="badge ${cfg.cls}">${cfg.text}</span>`;
  }

  async function loadNotifications() {
    try {
      const res = await get(`/notifications${unreadOnly ? '?unreadOnly=true' : ''}`);
      notifications = res.notifications || [];
      updateNotificationBadges(res.unreadCount || 0);
      renderNotifications();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderNotifications() {
    if (!notifications.length) {
      listEl.innerHTML = `
        <div class="empty-state">
          <h3>You're all caught up!</h3>
          <p>${unreadOnly ? 'No unread notifications right now.' : 'No notifications yet.'}</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = notifications
      .map(
        (n) => `
      <div class="notification-item ${n.isRead ? '' : 'unread'}">
        <div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
            ${typeBadge(n.type)}
            <span style="font-size:0.75rem;color:var(--text-muted);">${formatDateTime(n.createdAt)}</span>
          </div>
          <p style="font-size:0.92rem;font-weight:${n.isRead ? '400' : '600'};color:var(--text-primary);">
            ${escapeHtml(n.message)}
          </p>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
          ${
            n.relatedTaskId
              ? `<a href="tasks.html?taskId=${n.relatedTaskId}" class="btn btn-secondary btn-sm">View Task</a>`
              : n.relatedProjectId
              ? `<a href="project-details.html?id=${n.relatedProjectId}" class="btn btn-secondary btn-sm">View Project</a>`
              : ''
          }
          ${
            !n.isRead
              ? `<button type="button" class="btn btn-primary btn-sm" data-read-id="${n._id}">Mark Read</button>`
              : '<span style="font-size:0.78rem;color:var(--text-muted);">Read</span>'
          }
        </div>
      </div>
    `
      )
      .join('');

    listEl.querySelectorAll('[data-read-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const res = await put(`/notifications/${btn.dataset.readId}/read`, {});
          updateNotificationBadges(res.unreadCount || 0);
          await loadNotifications();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  filterAllBtn.addEventListener('click', () => {
    unreadOnly = false;
    filterAllBtn.className = 'btn btn-primary btn-sm';
    filterUnreadBtn.className = 'btn btn-secondary btn-sm';
    loadNotifications();
  });

  filterUnreadBtn.addEventListener('click', () => {
    unreadOnly = true;
    filterUnreadBtn.className = 'btn btn-primary btn-sm';
    filterAllBtn.className = 'btn btn-secondary btn-sm';
    loadNotifications();
  });

  markAllReadBtn.addEventListener('click', async () => {
    try {
      await put('/notifications/read-all', {});
      updateNotificationBadges(0);
      showToast('All notifications marked as read.', 'success');
      await loadNotifications();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.addEventListener('taskflow:notification', loadNotifications);

  await loadNotifications();
});
