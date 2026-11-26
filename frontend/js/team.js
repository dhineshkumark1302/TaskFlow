document.addEventListener('DOMContentLoaded', async () => {
  const { get, post } = window.TaskFlowAPI;
  const { initShell, escapeHtml, getInitials, statusBadge, formatDate, showToast } = window.TaskFlowApp;

  const user = await initShell({
    activePage: 'team',
    title: 'Team Management',
    subtitle: 'Manage team members, project assignments, and individual task workloads'
  });
  if (!user) return;

  let members = [];
  let projects = [];

  const teamGrid = document.getElementById('teamGrid');
  const teamSearch = document.getElementById('teamSearch');
  const addMemberModal = document.getElementById('addMemberModal');
  const addMemberForm = document.getElementById('addMemberForm');

  function closeModal() {
    addMemberModal.classList.remove('open');
    document.getElementById('addMemberAlert').className = 'alert';
  }

  document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
  addMemberModal.addEventListener('click', (e) => {
    if (e.target === addMemberModal) closeModal();
  });

  document.getElementById('openAddMemberBtn').addEventListener('click', () => {
    addMemberForm.reset();
    document.getElementById('memberPassword').value = 'Welcome123!';
    addMemberModal.classList.add('open');
  });

  async function loadTeamData() {
    try {
      const [teamRes, projRes] = await Promise.all([get('/team'), get('/projects')]);
      members = teamRes.members || [];
      projects = projRes.projects || [];

      document.getElementById('memberProject').innerHTML =
        '<option value="">None (Workspace directory only)</option>' +
        projects.map((p) => `<option value="${p._id}">${escapeHtml(p.name)}</option>`).join('');

      renderTeam();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderTeam() {
    const query = teamSearch.value.trim().toLowerCase();
    const filtered = members.filter(
      (m) =>
        m.name.toLowerCase().includes(query) ||
        m.email.toLowerCase().includes(query) ||
        m.role.toLowerCase().includes(query)
    );

    if (!filtered.length) {
      teamGrid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><p>No matching team members found.</p></div>';
      return;
    }

    teamGrid.innerHTML = filtered
      .map((member) => {
        const stats = member.taskStats || { total: 0, completed: 0, inProgress: 0, todo: 0, overdue: 0 };
        const assignedTasks = member.assignedTasks || [];

        return `
        <article class="card card-hover" style="display:flex;flex-direction:column;gap:14px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <div style="display:flex;align-items:center;gap:12px;">
              <span class="user-avatar lg">${escapeHtml(getInitials(member.name))}</span>
              <div>
                <h3 style="font-size:1.02rem;">${escapeHtml(member.name)}</h3>
                <div style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(member.email)}</div>
              </div>
            </div>
            <span class="badge badge-medium">${escapeHtml(member.role)}</span>
          </div>

          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;text-align:center;background:#f8fafc;padding:10px;border-radius:10px;border:1px solid var(--border-color);">
            <div><strong style="display:block;font-size:1rem;">${member.projectCount || 0}</strong><span style="font-size:0.7rem;color:var(--text-muted);">Projects</span></div>
            <div><strong style="display:block;font-size:1rem;">${stats.total}</strong><span style="font-size:0.7rem;color:var(--text-muted);">Tasks</span></div>
            <div><strong style="display:block;font-size:1rem;color:#059669;">${stats.completed}</strong><span style="font-size:0.7rem;color:var(--text-muted);">Done</span></div>
            <div><strong style="display:block;font-size:1rem;color:${stats.overdue > 0 ? '#dc2626' : '#64748b'};">${stats.overdue}</strong><span style="font-size:0.7rem;color:var(--text-muted);">Overdue</span></div>
          </div>

          <div>
            <div style="font-size:0.8rem;font-weight:700;color:var(--text-secondary);margin-bottom:8px;">
              Assigned Tasks (${assignedTasks.length})
            </div>
            <div class="list-stack" style="gap:8px;max-height:170px;overflow-y:auto;">
              ${
                assignedTasks.length
                  ? assignedTasks
                      .map(
                        (t) => `
                  <div class="list-item" style="padding:9px 11px;">
                    <div style="min-width:0;">
                      <div style="font-size:0.82rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(
                        t.title
                      )}</div>
                      <div style="font-size:0.72rem;color:var(--text-muted);">${escapeHtml(
                        t.projectName
                      )} • Due ${formatDate(t.dueDate)}</div>
                    </div>
                    ${statusBadge(t.status)}
                  </div>
                `
                      )
                      .join('')
                  : '<div style="font-size:0.8rem;color:var(--text-muted);padding:8px 0;">No tasks currently assigned.</div>'
              }
            </div>
          </div>
        </article>
      `;
      })
      .join('');
  }

  addMemberForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertBox = document.getElementById('addMemberAlert');

    try {
      await post('/team', {
        name: document.getElementById('memberName').value.trim(),
        email: document.getElementById('memberEmail').value.trim(),
        role: document.getElementById('memberRole').value,
        password: document.getElementById('memberPassword').value,
        projectId: document.getElementById('memberProject').value || undefined
      });
      closeModal();
      showToast('Team member added successfully!', 'success');
      await loadTeamData();
    } catch (err) {
      alertBox.textContent = err.message;
      alertBox.className = 'alert show alert-error';
    }
  });

  teamSearch.addEventListener('input', renderTeam);

  await loadTeamData();
});
