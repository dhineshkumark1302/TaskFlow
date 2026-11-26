document.addEventListener('DOMContentLoaded', async () => {
  const { get, post, put } = window.TaskFlowAPI;
  const {
    initShell,
    escapeHtml,
    getInitials,
    formatDate,
    formatDateInput,
    priorityBadge,
    showToast
  } = window.TaskFlowApp;

  const user = await initShell({
    activePage: 'projects',
    title: 'Project Details',
    subtitle: 'View progress, manage team members, and move project tasks'
  });
  if (!user) return;

  const params = new URLSearchParams(window.location.search);
  const projectId = params.get('id');
  if (!projectId) {
    window.location.href = 'projects.html';
    return;
  }

  document.getElementById('openFullKanbanLink').href = `tasks.html?projectId=${projectId}`;

  let currentProject = null;
  let projectTasks = [];
  let allUsers = [];
  let detailChart = null;
  let draggedTaskId = null;

  const membersModal = document.getElementById('membersModal');
  const quickTaskModal = document.getElementById('quickTaskModal');

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      membersModal.classList.remove('open');
      quickTaskModal.classList.remove('open');
    });
  });

  if (window.TaskFlowSocket) {
    window.TaskFlowSocket.joinProject(projectId);
    const socket = window.TaskFlowSocket.getSocket();
    if (socket) {
      socket.on('taskCreated', () => loadProjectDetails());
      socket.on('taskUpdated', () => loadProjectDetails());
      socket.on('taskDeleted', () => loadProjectDetails());
    }
  }

  async function loadUsers() {
    const res = await get('/team');
    allUsers = res.members || [];
  }

  async function loadProjectDetails() {
    try {
      const res = await get(`/projects/${projectId}`);
      currentProject = res.project;
      projectTasks = res.tasks || [];
      renderProjectHeader();
      renderMembersList();
      renderChart();
      renderKanban();
    } catch (err) {
      showToast(err.message, 'error');
      setTimeout(() => {
        window.location.href = 'projects.html';
      }, 1200);
    }
  }

  function renderProjectHeader() {
    const stats = currentProject.stats || { totalTasks: 0, completedTasks: 0, progress: 0 };
    document.getElementById('detailProjectName').textContent = currentProject.name;
    document.getElementById('detailProjectPriority').innerHTML = priorityBadge(currentProject.priority);
    document.getElementById('detailProjectDesc').textContent = currentProject.description;
    document.getElementById('detailStartDate').textContent = formatDate(currentProject.startDate);
    document.getElementById('detailDeadline').textContent = formatDate(currentProject.deadline);
    document.getElementById('detailOwner').textContent = currentProject.owner
      ? currentProject.owner.name
      : 'Unknown';
    document.getElementById('detailProgressPct').textContent = `${stats.progress}%`;
    document.getElementById('detailProgressBar').style.width = `${stats.progress}%`;
    document.getElementById('detailTaskSummary').textContent = `${stats.completedTasks} / ${stats.totalTasks} tasks completed`;
  }

  function renderMembersList() {
    const list = document.getElementById('projectMembersList');
    const members = currentProject.members || [];
    if (!members.length) {
      list.innerHTML = '<div class="empty-state"><p>No team members assigned yet.</p></div>';
      return;
    }

    list.innerHTML = members
      .map(
        (m) => `
      <div class="list-item">
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="user-avatar">${escapeHtml(getInitials(m.name))}</span>
          <div>
            <div style="font-weight:600;font-size:0.9rem;">${escapeHtml(m.name)}</div>
            <div style="font-size:0.76rem;color:var(--text-muted);">${escapeHtml(m.email)}</div>
          </div>
        </div>
        <span class="badge badge-medium">${escapeHtml(m.role)}</span>
      </div>
    `
      )
      .join('');
  }

  function renderChart() {
    if (typeof Chart === 'undefined') return;
    const stats = currentProject.stats || { todoTasks: 0, inProgressTasks: 0, completedTasks: 0 };
    const ctx = document.getElementById('projectDetailChart').getContext('2d');
    if (detailChart) detailChart.destroy();

    detailChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['TO DO', 'IN PROGRESS', 'COMPLETED'],
        datasets: [
          {
            data: [stats.todoTasks, stats.inProgressTasks, stats.completedTasks],
            backgroundColor: ['#3b82f6', '#7c3aed', '#10b981'],
            borderWidth: 2,
            borderColor: '#ffffff'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: { position: 'bottom', labels: { usePointStyle: true } }
        }
      }
    });
  }

  function renderKanban() {
    const todo = projectTasks.filter((t) => t.status === 'TO DO');
    const prog = projectTasks.filter((t) => t.status === 'IN PROGRESS');
    const comp = projectTasks.filter((t) => t.status === 'COMPLETED');

    document.getElementById('colCountTodo').textContent = todo.length;
    document.getElementById('colCountProgress').textContent = prog.length;
    document.getElementById('colCountCompleted').textContent = comp.length;

    renderCol('colListTodo', todo);
    renderCol('colListProgress', prog);
    renderCol('colListCompleted', comp);
    bindDragEvents();
  }

  function renderCol(containerId, items) {
    const el = document.getElementById(containerId);
    if (!items.length) {
      el.innerHTML =
        '<div style="text-align:center;padding:24px 10px;color:#64748b;font-size:0.82rem;">Drop tasks here</div>';
      return;
    }

    el.innerHTML = items
      .map(
        (task) => `
      <div class="task-card" draggable="true" data-task-id="${task._id}">
        <div class="task-card-top">
          ${priorityBadge(task.priority)}
          <span style="font-size:0.74rem;color:var(--text-muted);">Due ${formatDate(task.dueDate)}</span>
        </div>
        <a href="tasks.html?projectId=${projectId}&taskId=${task._id}" class="task-card-title">${escapeHtml(
          task.title
        )}</a>
        <p class="task-card-desc">${escapeHtml(task.description || 'No description')}</p>
        <div class="task-card-footer">
          <div class="task-assignee">
            <span class="user-avatar sm">${escapeHtml(
              task.assignedTo ? getInitials(task.assignedTo.name) : '?'
            )}</span>
            <span>${escapeHtml(task.assignedTo ? task.assignedTo.name : 'Unassigned')}</span>
          </div>
          <select class="task-quick-move" data-move-id="${task._id}">
            <option value="TO DO" ${task.status === 'TO DO' ? 'selected' : ''}>TO DO</option>
            <option value="IN PROGRESS" ${task.status === 'IN PROGRESS' ? 'selected' : ''}>IN PROGRESS</option>
            <option value="COMPLETED" ${task.status === 'COMPLETED' ? 'selected' : ''}>COMPLETED</option>
          </select>
        </div>
      </div>
    `
      )
      .join('');

    el.querySelectorAll('[data-move-id]').forEach((select) => {
      select.addEventListener('change', async (e) => {
        await moveTask(select.dataset.moveId, e.target.value);
      });
    });
  }

  function bindDragEvents() {
    document.querySelectorAll('#detailKanbanBoard .task-card').forEach((card) => {
      card.addEventListener('dragstart', () => {
        draggedTaskId = card.dataset.taskId;
        card.classList.add('dragging');
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
      });
    });

    document.querySelectorAll('#detailKanbanBoard .kanban-column').forEach((col) => {
      col.addEventListener('dragover', (e) => {
        e.preventDefault();
        col.classList.add('drag-over');
      });
      col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
      col.addEventListener('drop', async (e) => {
        e.preventDefault();
        col.classList.remove('drag-over');
        if (draggedTaskId) {
          await moveTask(draggedTaskId, col.dataset.status);
          draggedTaskId = null;
        }
      });
    });
  }

  async function moveTask(taskId, status) {
    try {
      await put(`/tasks/${taskId}`, { status });
      showToast(`Task moved to ${status}`, 'success');
      await loadProjectDetails();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function openEditProjectModal() {
    if (!currentProject) return;
    document.getElementById('epName').value = currentProject.name;
    document.getElementById('epDesc').value = currentProject.description;
    document.getElementById('epStart').value = formatDateInput(currentProject.startDate);
    document.getElementById('epDeadline').value = formatDateInput(currentProject.deadline);
    document.getElementById('epPriority').value = currentProject.priority;

    const currentMemberIds = new Set((currentProject.members || []).map((m) => m._id.toString()));
    const ownerId = currentProject.owner ? currentProject.owner._id.toString() : '';

    document.getElementById('epMembersList').innerHTML = allUsers
      .map(
        (u) => `
      <label class="member-checkbox-item">
        <input type="checkbox" name="epMembers" value="${u._id}" ${
          currentMemberIds.has(u._id.toString()) || u._id.toString() === ownerId ? 'checked' : ''
        } ${u._id.toString() === ownerId ? 'disabled' : ''} />
        <span>${escapeHtml(u.name)} <small style="color:var(--text-muted)">(${escapeHtml(u.role)})</small></span>
      </label>
    `
      )
      .join('');

    membersModal.classList.add('open');
  }

  document.getElementById('manageMembersBtn').addEventListener('click', openEditProjectModal);
  document.getElementById('editThisProjectBtn').addEventListener('click', openEditProjectModal);

  document.getElementById('editProjectForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertBox = document.getElementById('editProjectAlert');
    const selectedMembers = Array.from(document.querySelectorAll('input[name="epMembers"]:checked')).map(
      (cb) => cb.value
    );

    try {
      await put(`/projects/${projectId}`, {
        name: document.getElementById('epName').value.trim(),
        description: document.getElementById('epDesc').value.trim(),
        startDate: document.getElementById('epStart').value,
        deadline: document.getElementById('epDeadline').value,
        priority: document.getElementById('epPriority').value,
        members: selectedMembers
      });
      membersModal.classList.remove('open');
      showToast('Project & team members updated!', 'success');
      await loadProjectDetails();
    } catch (err) {
      alertBox.textContent = err.message;
      alertBox.className = 'alert show alert-error';
    }
  });

  document.getElementById('addProjectTaskBtn').addEventListener('click', () => {
    const assigneeSelect = document.getElementById('qtAssignee');
    assigneeSelect.innerHTML =
      '<option value="">Unassigned</option>' +
      allUsers.map((u) => `<option value="${u._id}">${escapeHtml(u.name)} (${escapeHtml(u.role)})</option>`).join('');

    const today = new Date().toISOString().split('T')[0];
    const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
    document.getElementById('qtStart').value = today;
    document.getElementById('qtDue').value = nextWeek;
    quickTaskModal.classList.add('open');
  });

  document.getElementById('quickTaskForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertBox = document.getElementById('quickTaskAlert');
    try {
      await post('/tasks', {
        title: document.getElementById('qtTitle').value.trim(),
        description: document.getElementById('qtDesc').value.trim(),
        projectId,
        assignedTo: document.getElementById('qtAssignee').value || null,
        priority: document.getElementById('qtPriority').value,
        status: 'TO DO',
        startDate: document.getElementById('qtStart').value,
        dueDate: document.getElementById('qtDue').value
      });
      quickTaskModal.classList.remove('open');
      document.getElementById('quickTaskForm').reset();
      showToast('Task added to project!', 'success');
      await loadProjectDetails();
    } catch (err) {
      alertBox.textContent = err.message;
      alertBox.className = 'alert show alert-error';
    }
  });

  await loadUsers();
  await loadProjectDetails();
});
