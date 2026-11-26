document.addEventListener('DOMContentLoaded', async () => {
  const { get, post, put, del } = window.TaskFlowAPI;
  const { initShell, escapeHtml, getInitials, formatDate, formatDateInput, priorityBadge, showToast } =
    window.TaskFlowApp;

  const user = await initShell({
    activePage: 'projects',
    title: 'Projects',
    subtitle: 'Create, organize, and track progress across all team initiatives'
  });
  if (!user) return;

  let allTeamMembers = [];
  let currentProjects = [];

  const projectsGrid = document.getElementById('projectsGrid');
  const projectModal = document.getElementById('projectModal');
  const projectForm = document.getElementById('projectForm');
  const projectSearch = document.getElementById('projectSearch');
  const projectPriorityFilter = document.getElementById('projectPriorityFilter');

  function openModal() {
    projectModal.classList.add('open');
  }

  function closeModal() {
    projectModal.classList.remove('open');
    document.getElementById('projectFormAlert').className = 'alert';
  }

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', closeModal);
  });

  projectModal.addEventListener('click', (e) => {
    if (e.target === projectModal) closeModal();
  });

  async function loadTeam() {
    try {
      const res = await get('/team');
      allTeamMembers = res.members || [];
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderMemberCheckboxes(selectedIds = []) {
    const selectedSet = new Set(selectedIds.map((id) => id.toString()));
    const container = document.getElementById('projectMembersChecklist');
    container.innerHTML = allTeamMembers
      .map(
        (m) => `
      <label class="member-checkbox-item">
        <input type="checkbox" name="projectMembers" value="${m._id}" ${
          selectedSet.has(m._id.toString()) || m._id.toString() === user._id.toString() ? 'checked' : ''
        } ${m._id.toString() === user._id.toString() ? 'disabled' : ''} />
        <span>${escapeHtml(m.name)} <small style="color:var(--text-muted)">(${escapeHtml(m.role)})</small></span>
      </label>
    `
      )
      .join('');
  }

  async function loadProjects() {
    try {
      const params = new URLSearchParams();
      if (projectSearch.value.trim()) params.set('search', projectSearch.value.trim());
      if (projectPriorityFilter.value) params.set('priority', projectPriorityFilter.value);

      const query = params.toString() ? `?${params.toString()}` : '';
      const res = await get(`/projects${query}`);
      currentProjects = res.projects || [];
      renderProjects();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderProjects() {
    if (!currentProjects.length) {
      projectsGrid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <h3>No projects found</h3>
          <p style="margin-bottom:14px;">Create your first project to organize tasks and collaborate with your team.</p>
          <button type="button" class="btn btn-primary" onclick="document.getElementById('openNewProjectBtn').click()">+ Create Project</button>
        </div>
      `;
      return;
    }

    projectsGrid.innerHTML = currentProjects
      .map((project) => {
        const stats = project.stats || { totalTasks: 0, completedTasks: 0, progress: 0 };
        const members = project.members || [];
        const isOwner = project.owner && project.owner._id === user._id;
        const canEdit = isOwner || ['Admin', 'Project Manager'].includes(user.role);

        return `
        <article class="card card-hover project-card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
            <div>
              <a href="project-details.html?id=${project._id}" style="font-size:1.08rem;font-weight:700;color:var(--text-primary);">
                ${escapeHtml(project.name)}
              </a>
              <div style="font-size:0.76rem;color:var(--text-muted);margin-top:2px;">
                Owner: ${escapeHtml(project.owner ? project.owner.name : 'Unknown')}
              </div>
            </div>
            ${priorityBadge(project.priority)}
          </div>

          <p class="project-card-desc">${escapeHtml(project.description)}</p>

          <div>
            <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-bottom:6px;">
              <span style="color:var(--text-muted);">Progress (${stats.completedTasks}/${stats.totalTasks} tasks)</span>
              <strong style="color:var(--primary-blue);">${stats.progress}%</strong>
            </div>
            <div class="progress-bar-track">
              <div class="progress-bar-fill" style="width:${stats.progress}%"></div>
            </div>
          </div>

          <div class="project-meta">
            <span>Start: ${formatDate(project.startDate)}</span>
            <span>Due: ${formatDate(project.deadline)}</span>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;padding-top:10px;border-top:1px solid #f1f5f9;">
            <div class="avatar-stack" title="${members.map((m) => escapeHtml(m.name)).join(', ')}">
              ${members
                .slice(0, 4)
                .map((m) => `<span class="user-avatar sm">${escapeHtml(getInitials(m.name))}</span>`)
                .join('')}
              ${
                members.length > 4
                  ? `<span class="user-avatar sm" style="background:#e2e8f0;color:#334155;">+${members.length - 4}</span>`
                  : ''
              }
            </div>

            <div style="display:flex;gap:6px;">
              <a href="project-details.html?id=${project._id}" class="btn btn-secondary btn-sm">View</a>
              ${
                canEdit
                  ? `<button type="button" class="btn btn-secondary btn-sm" data-edit-id="${project._id}">Edit</button>`
                  : ''
              }
              ${
                isOwner || user.role === 'Admin'
                  ? `<button type="button" class="btn btn-danger btn-sm" data-delete-id="${project._id}">Delete</button>`
                  : ''
              }
            </div>
          </div>
        </article>
      `;
      })
      .join('');

    projectsGrid.querySelectorAll('[data-edit-id]').forEach((btn) => {
      btn.addEventListener('click', () => openEditProject(btn.dataset.editId));
    });

    projectsGrid.querySelectorAll('[data-delete-id]').forEach((btn) => {
      btn.addEventListener('click', () => handleDeleteProject(btn.dataset.deleteId));
    });
  }

  document.getElementById('openNewProjectBtn').addEventListener('click', () => {
    document.getElementById('projectModalTitle').textContent = 'Create New Project';
    document.getElementById('projectIdField').value = '';
    projectForm.reset();

    const today = new Date().toISOString().split('T')[0];
    const nextMonth = new Date(Date.now() + 21 * 86400000).toISOString().split('T')[0];
    document.getElementById('projectStartDate').value = today;
    document.getElementById('projectDeadline').value = nextMonth;
    renderMemberCheckboxes([user._id]);
    openModal();
  });

  function openEditProject(id) {
    const project = currentProjects.find((p) => p._id === id);
    if (!project) return;

    document.getElementById('projectModalTitle').textContent = 'Edit Project';
    document.getElementById('projectIdField').value = project._id;
    document.getElementById('projectName').value = project.name;
    document.getElementById('projectDescription').value = project.description;
    document.getElementById('projectStartDate').value = formatDateInput(project.startDate);
    document.getElementById('projectDeadline').value = formatDateInput(project.deadline);
    document.getElementById('projectPriority').value = project.priority;

    const memberIds = (project.members || []).map((m) => m._id || m);
    renderMemberCheckboxes(memberIds);
    openModal();
  }

  async function handleDeleteProject(id) {
    const project = currentProjects.find((p) => p._id === id);
    if (!confirm(`Delete "${project ? project.name : 'this project'}" and all its tasks?`)) return;

    try {
      await del(`/projects/${id}`);
      showToast('Project deleted successfully.', 'success');
      await loadProjects();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  projectForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertBox = document.getElementById('projectFormAlert');
    const id = document.getElementById('projectIdField').value;

    const checkedMembers = Array.from(
      document.querySelectorAll('input[name="projectMembers"]:checked')
    ).map((cb) => cb.value);

    const payload = {
      name: document.getElementById('projectName').value.trim(),
      description: document.getElementById('projectDescription').value.trim(),
      startDate: document.getElementById('projectStartDate').value,
      deadline: document.getElementById('projectDeadline').value,
      priority: document.getElementById('projectPriority').value,
      members: checkedMembers
    };

    if (new Date(payload.deadline) < new Date(payload.startDate)) {
      alertBox.textContent = 'Deadline cannot be earlier than start date.';
      alertBox.className = 'alert show alert-error';
      return;
    }

    try {
      if (id) {
        await put(`/projects/${id}`, payload);
        showToast('Project updated successfully.', 'success');
      } else {
        await post('/projects', payload);
        showToast('Project created successfully.', 'success');
      }
      closeModal();
      await loadProjects();
    } catch (err) {
      alertBox.textContent = err.message;
      alertBox.className = 'alert show alert-error';
    }
  });

  let searchTimer = null;
  projectSearch.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadProjects, 250);
  });
  projectPriorityFilter.addEventListener('change', loadProjects);

  await loadTeam();
  await loadProjects();
});
