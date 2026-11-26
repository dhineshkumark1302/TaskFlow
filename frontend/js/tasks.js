document.addEventListener('DOMContentLoaded', async () => {
  const { get, post, put, del } = window.TaskFlowAPI;
  const {
    initShell,
    escapeHtml,
    getInitials,
    formatDate,
    formatDateInput,
    formatDateTime,
    priorityBadge,
    statusBadge,
    showToast
  } = window.TaskFlowApp;

  const user = await initShell({
    activePage: 'tasks',
    title: 'Kanban Task Board',
    subtitle: 'Drag and drop tasks across columns, assign teammates, and discuss in real time'
  });
  if (!user) return;

  let projects = [];
  let teamMembers = [];
  let tasks = [];
  let activeTaskId = null;
  let draggedTaskId = null;

  const urlParams = new URLSearchParams(window.location.search);
  const initialProjectId = urlParams.get('projectId') || '';
  const initialTaskId = urlParams.get('taskId') || '';

  const taskSearch = document.getElementById('taskSearch');
  const filterProject = document.getElementById('filterProject');
  const filterStatus = document.getElementById('filterStatus');
  const filterPriority = document.getElementById('filterPriority');
  const filterAssignee = document.getElementById('filterAssignee');
  const sortTasks = document.getElementById('sortTasks');

  const taskFormModal = document.getElementById('taskFormModal');
  const taskDetailModal = document.getElementById('taskDetailModal');
  const taskForm = document.getElementById('taskForm');

  function closeModals() {
    taskFormModal.classList.remove('open');
    taskDetailModal.classList.remove('open');
    document.getElementById('taskFormAlert').className = 'alert';
  }

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', closeModals);
  });

  [taskFormModal, taskDetailModal].forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModals();
    });
  });

  async function loadMetadata() {
    const [projRes, teamRes] = await Promise.all([get('/projects'), get('/team')]);
    projects = projRes.projects || [];
    teamMembers = teamRes.members || [];

    // Populate filter dropdowns
    filterProject.innerHTML =
      '<option value="">All Projects</option>' +
      projects.map((p) => `<option value="${p._id}">${escapeHtml(p.name)}</option>`).join('');
    if (initialProjectId) {
      filterProject.value = initialProjectId;
    }

    filterAssignee.innerHTML =
      '<option value="">All Members</option><option value="unassigned">Unassigned</option>' +
      teamMembers.map((m) => `<option value="${m._id}">${escapeHtml(m.name)}</option>`).join('');

    // Populate modal dropdowns
    document.getElementById('taskProject').innerHTML = projects
      .map((p) => `<option value="${p._id}">${escapeHtml(p.name)}</option>`)
      .join('');

    document.getElementById('taskAssignee').innerHTML =
      '<option value="">Unassigned</option>' +
      teamMembers
        .map((m) => `<option value="${m._id}">${escapeHtml(m.name)} (${escapeHtml(m.role)})</option>`)
        .join('');

    // Subscribe to project rooms via Socket.IO
    if (window.TaskFlowSocket) {
      const socket = window.TaskFlowSocket.getSocket();
      projects.forEach((p) => window.TaskFlowSocket.joinProject(p._id));
      if (socket) {
        socket.on('taskCreated', () => loadTasks());
        socket.on('taskUpdated', () => loadTasks());
        socket.on('taskDeleted', () => loadTasks());
        socket.on('commentAdded', (comment) => {
          if (activeTaskId && comment.taskId === activeTaskId && taskDetailModal.classList.contains('open')) {
            loadComments(activeTaskId);
          }
        });
      }
    }
  }

  async function loadTasks() {
    try {
      const params = new URLSearchParams();
      if (taskSearch.value.trim()) params.set('search', taskSearch.value.trim());
      if (filterProject.value) params.set('projectId', filterProject.value);
      if (filterStatus.value) params.set('status', filterStatus.value);
      if (filterPriority.value) params.set('priority', filterPriority.value);
      if (filterAssignee.value) params.set('assignedTo', filterAssignee.value);
      if (sortTasks.value) params.set('sort', sortTasks.value);

      const query = params.toString() ? `?${params.toString()}` : '';
      const res = await get(`/tasks${query}`);
      tasks = res.tasks || [];
      renderBoard();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderBoard() {
    const todo = tasks.filter((t) => t.status === 'TO DO');
    const prog = tasks.filter((t) => t.status === 'IN PROGRESS');
    const comp = tasks.filter((t) => t.status === 'COMPLETED');

    document.getElementById('countTodo').textContent = todo.length;
    document.getElementById('countProgress').textContent = prog.length;
    document.getElementById('countCompleted').textContent = comp.length;

    renderColumn('listTodo', todo);
    renderColumn('listProgress', prog);
    renderColumn('listCompleted', comp);
    bindDragAndDrop();
  }

  function renderColumn(elementId, columnTasks) {
    const container = document.getElementById(elementId);
    if (!columnTasks.length) {
      container.innerHTML =
        '<div style="text-align:center;padding:28px 12px;color:#64748b;font-size:0.83rem;">No tasks in this column</div>';
      return;
    }

    const now = new Date();

    container.innerHTML = columnTasks
      .map((task) => {
        const isOverdue = task.status !== 'COMPLETED' && new Date(task.dueDate) < now;
        const projName = task.projectId ? task.projectId.name : 'Project';
        const assigneeName = task.assignedTo ? task.assignedTo.name : 'Unassigned';

        return `
        <article class="task-card" draggable="true" data-task-id="${task._id}">
          <div class="task-card-top">
            <span class="task-project-tag" title="${escapeHtml(projName)}">${escapeHtml(projName)}</span>
            ${priorityBadge(task.priority)}
          </div>

          <div class="task-card-title" data-open-detail="${task._id}">
            ${escapeHtml(task.title)}
          </div>

          <p class="task-card-desc">${escapeHtml(task.description || 'No description provided.')}</p>

          <div class="task-card-footer">
            <div class="task-assignee">
              <span class="user-avatar sm">${escapeHtml(task.assignedTo ? getInitials(assigneeName) : '?')}</span>
              <span>${escapeHtml(assigneeName)}</span>
            </div>
            <span style="font-weight:600;color:${isOverdue ? '#dc2626' : '#64748b'};">
              ${isOverdue ? 'Overdue ' : ''}${formatDate(task.dueDate)}
            </span>
          </div>

          <div class="task-actions-row">
            <select class="task-quick-move" data-status-select="${task._id}" aria-label="Change task status">
              <option value="TO DO" ${task.status === 'TO DO' ? 'selected' : ''}>TO DO</option>
              <option value="IN PROGRESS" ${task.status === 'IN PROGRESS' ? 'selected' : ''}>IN PROGRESS</option>
              <option value="COMPLETED" ${task.status === 'COMPLETED' ? 'selected' : ''}>COMPLETED</option>
            </select>
            <div style="display:flex;gap:5px;">
              <button type="button" class="btn btn-secondary btn-sm" data-open-detail="${task._id}">Discuss</button>
              <button type="button" class="btn btn-secondary btn-sm" data-edit-task="${task._id}">Edit</button>
            </div>
          </div>
        </article>
      `;
      })
      .join('');

    container.querySelectorAll('[data-open-detail]').forEach((el) => {
      el.addEventListener('click', () => openTaskDetail(el.dataset.openDetail));
    });

    container.querySelectorAll('[data-edit-task]').forEach((btn) => {
      btn.addEventListener('click', () => openEditTaskModal(btn.dataset.editTask));
    });

    container.querySelectorAll('[data-status-select]').forEach((sel) => {
      sel.addEventListener('change', async (e) => {
        await updateTaskStatus(sel.dataset.statusSelect, e.target.value);
      });
    });
  }

  function bindDragAndDrop() {
    document.querySelectorAll('#kanbanBoard .task-card').forEach((card) => {
      card.addEventListener('dragstart', (e) => {
        draggedTaskId = card.dataset.taskId;
        card.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', draggedTaskId);
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
      });
    });

    document.querySelectorAll('#kanbanBoard .kanban-column').forEach((col) => {
      col.addEventListener('dragover', (e) => {
        e.preventDefault();
        col.classList.add('drag-over');
      });

      col.addEventListener('dragleave', () => {
        col.classList.remove('drag-over');
      });

      col.addEventListener('drop', async (e) => {
        e.preventDefault();
        col.classList.remove('drag-over');
        const id = draggedTaskId || e.dataTransfer.getData('text/plain');
        const newStatus = col.dataset.status;
        if (id && newStatus) {
          await updateTaskStatus(id, newStatus);
          draggedTaskId = null;
        }
      });
    });
  }

  async function updateTaskStatus(taskId, status) {
    const task = tasks.find((t) => t._id === taskId);
    if (task && task.status === status) return;
    try {
      await put(`/tasks/${taskId}`, { status });
      showToast(`Task updated to ${status}`, 'success');
      await loadTasks();
    } catch (err) {
      showToast(err.message, 'error');
      await loadTasks();
    }
  }

  document.getElementById('openNewTaskBtn').addEventListener('click', () => {
    if (!projects.length) {
      showToast('Please create a project first before adding tasks.', 'error');
      return;
    }
    document.getElementById('taskModalTitle').textContent = 'Create New Task';
    document.getElementById('taskIdField').value = '';
    taskForm.reset();

    if (filterProject.value) {
      document.getElementById('taskProject').value = filterProject.value;
    }
    const today = new Date().toISOString().split('T')[0];
    const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
    document.getElementById('taskStartDate').value = today;
    document.getElementById('taskDueDate').value = nextWeek;
    taskFormModal.classList.add('open');
  });

  function openEditTaskModal(taskId) {
    const task = tasks.find((t) => t._id === taskId);
    if (!task) return;

    closeModals();
    document.getElementById('taskModalTitle').textContent = 'Edit Task';
    document.getElementById('taskIdField').value = task._id;
    document.getElementById('taskTitle').value = task.title;
    document.getElementById('taskDescription').value = task.description || '';
    document.getElementById('taskProject').value = task.projectId ? task.projectId._id : '';
    document.getElementById('taskAssignee').value = task.assignedTo ? task.assignedTo._id : '';
    document.getElementById('taskPriority').value = task.priority;
    document.getElementById('taskStatus').value = task.status;
    document.getElementById('taskStartDate').value = formatDateInput(task.startDate || task.createdAt);
    document.getElementById('taskDueDate').value = formatDateInput(task.dueDate);
    taskFormModal.classList.add('open');
  }

  taskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertBox = document.getElementById('taskFormAlert');
    const id = document.getElementById('taskIdField').value;

    const payload = {
      title: document.getElementById('taskTitle').value.trim(),
      description: document.getElementById('taskDescription').value.trim(),
      projectId: document.getElementById('taskProject').value,
      assignedTo: document.getElementById('taskAssignee').value || null,
      priority: document.getElementById('taskPriority').value,
      status: document.getElementById('taskStatus').value,
      startDate: document.getElementById('taskStartDate').value,
      dueDate: document.getElementById('taskDueDate').value
    };

    if (new Date(payload.dueDate) < new Date(payload.startDate)) {
      alertBox.textContent = 'Due date cannot be earlier than start date.';
      alertBox.className = 'alert show alert-error';
      return;
    }

    try {
      if (id) {
        await put(`/tasks/${id}`, payload);
        showToast('Task updated successfully.', 'success');
      } else {
        await post('/tasks', payload);
        showToast('Task created successfully.', 'success');
      }
      closeModals();
      await loadTasks();
    } catch (err) {
      alertBox.textContent = err.message;
      alertBox.className = 'alert show alert-error';
    }
  });

  async function openTaskDetail(taskId) {
    const task = tasks.find((t) => t._id === taskId);
    if (!task) return;

    activeTaskId = taskId;
    document.getElementById('detailTaskProjectBadge').textContent = task.projectId
      ? task.projectId.name
      : 'Project';
    document.getElementById('detailTaskTitle').textContent = task.title;
    document.getElementById('detailTaskBadges').innerHTML = `${statusBadge(task.status)} ${priorityBadge(
      task.priority
    )}`;
    document.getElementById('detailTaskDesc').textContent = task.description || 'No description provided.';
    document.getElementById('detailTaskAssignee').textContent = task.assignedTo
      ? task.assignedTo.name
      : 'Unassigned';
    document.getElementById('detailTaskStart').textContent = formatDate(task.startDate || task.createdAt);
    document.getElementById('detailTaskDue').textContent = formatDate(task.dueDate);
    document.getElementById('detailTaskCreated').textContent = formatDate(task.createdAt);

    taskDetailModal.classList.add('open');
    await loadComments(taskId);
  }

  async function loadComments(taskId) {
    const thread = document.getElementById('commentsThread');
    thread.innerHTML = '<p style="font-size:0.84rem;color:var(--text-muted);">Loading comments...</p>';
    try {
      const res = await get(`/comments/${taskId}`);
      const comments = res.comments || [];
      if (!comments.length) {
        thread.innerHTML =
          '<p style="font-size:0.84rem;color:var(--text-muted);text-align:center;padding:14px;">No comments yet. Start the discussion below!</p>';
        return;
      }

      thread.innerHTML = comments
        .map(
          (c) => `
        <div class="comment-item">
          <div class="comment-head">
            <span class="comment-author">${escapeHtml(c.userId ? c.userId.name : 'Member')}</span>
            <span class="comment-time">${formatDateTime(c.createdAt)}</span>
          </div>
          <div class="comment-body">${escapeHtml(c.message)}</div>
        </div>
      `
        )
        .join('');
      thread.scrollTop = thread.scrollHeight;
    } catch (err) {
      thread.innerHTML = `<p style="color:#dc2626;font-size:0.84rem;">${escapeHtml(err.message)}</p>`;
    }
  }

  document.getElementById('commentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeTaskId) return;
    const input = document.getElementById('commentInput');
    const message = input.value.trim();
    if (!message) return;

    try {
      await post('/comments', { taskId: activeTaskId, message });
      input.value = '';
      await loadComments(activeTaskId);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('detailEditBtn').addEventListener('click', () => {
    if (activeTaskId) openEditTaskModal(activeTaskId);
  });

  document.getElementById('detailDeleteBtn').addEventListener('click', async () => {
    if (!activeTaskId) return;
    if (!confirm('Are you sure you want to delete this task?')) return;
    try {
      await del(`/tasks/${activeTaskId}`);
      closeModals();
      showToast('Task deleted successfully.', 'success');
      await loadTasks();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  let searchTimer = null;
  taskSearch.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadTasks, 250);
  });

  [filterProject, filterStatus, filterPriority, filterAssignee, sortTasks].forEach((el) => {
    el.addEventListener('change', loadTasks);
  });

  await loadMetadata();
  await loadTasks();

  if (initialTaskId) {
    openTaskDetail(initialTaskId);
  }
});
