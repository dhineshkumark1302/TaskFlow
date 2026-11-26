document.addEventListener('DOMContentLoaded', async () => {
  const { get } = window.TaskFlowAPI;
  const { initShell, escapeHtml, formatDate, formatDateTime, priorityBadge } = window.TaskFlowApp;

  const user = await initShell({
    activePage: 'dashboard',
    title: 'Dashboard & Analytics',
    subtitle: 'Monitor project progress, task velocity, and team performance'
  });
  if (!user) return;

  document.getElementById('welcomeHeading').textContent = `Welcome back, ${user.name}!`;

  let progressChart = null;
  let priorityChart = null;
  let teamChart = null;

  async function loadDashboard() {
    try {
      const data = await get('/analytics');
      const { summary, projectProgress, priorityDistribution, teamPerformance, recentActivities, upcomingDeadlines } =
        data;

      // Update KPI cards
      document.getElementById('statTotalProjects').textContent = summary.totalProjects;
      document.getElementById('statTotalTasks').textContent = summary.totalTasks;
      document.getElementById('statCompletionRate').textContent = `${summary.completionPercentage}% completion rate`;
      document.getElementById('statCompletedTasks').textContent = summary.completedTasks;
      document.getElementById('statPendingTasks').textContent = summary.pendingTasks;
      document.getElementById('statInProgressTasks').textContent = summary.inProgressTasks;
      document.getElementById('statOverdueTasks').textContent = summary.overdueTasks;

      renderCharts(projectProgress, priorityDistribution, teamPerformance);
      renderProjectBreakdown(projectProgress);
      renderRecentActivities(recentActivities);
      renderUpcomingDeadlines(upcomingDeadlines);
    } catch (err) {
      window.TaskFlowApp.showToast(err.message, 'error');
    }
  }

  function renderCharts(projectProgress, priorityDistribution, teamPerformance) {
    if (typeof Chart === 'undefined') return;

    // 1. Project Progress Bar Chart
    const progCtx = document.getElementById('projectProgressChart').getContext('2d');
    if (progressChart) progressChart.destroy();
    progressChart = new Chart(progCtx, {
      type: 'bar',
      data: {
        labels: projectProgress.map((p) => (p.name.length > 18 ? p.name.slice(0, 18) + '...' : p.name)),
        datasets: [
          {
            label: 'Completion %',
            data: projectProgress.map((p) => p.percentage),
            backgroundColor: ['#2563eb', '#7c3aed', '#4f46e5', '#0ea5e9', '#8b5cf6'],
            borderRadius: 8,
            maxBarThickness: 44
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            max: 100,
            ticks: { callback: (val) => `${val}%` },
            grid: { color: '#f1f5f9' }
          },
          x: { grid: { display: false } }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.parsed.y}% completed`
            }
          }
        }
      }
    });

    // 2. Priority Distribution Doughnut Chart
    const prioCtx = document.getElementById('priorityDistChart').getContext('2d');
    if (priorityChart) priorityChart.destroy();
    priorityChart = new Chart(prioCtx, {
      type: 'doughnut',
      data: {
        labels: ['Low', 'Medium', 'High', 'Urgent'],
        datasets: [
          {
            data: [
              priorityDistribution.Low || 0,
              priorityDistribution.Medium || 0,
              priorityDistribution.High || 0,
              priorityDistribution.Urgent || 0
            ],
            backgroundColor: ['#94a3b8', '#3b82f6', '#f59e0b', '#ef4444'],
            borderWidth: 2,
            borderColor: '#ffffff'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { usePointStyle: true, padding: 16 }
          }
        }
      }
    });

    // 3. Team Performance Chart
    const teamCtx = document.getElementById('teamPerfChart').getContext('2d');
    if (teamChart) teamChart.destroy();
    teamChart = new Chart(teamCtx, {
      type: 'bar',
      data: {
        labels: teamPerformance.map((m) => m.name.split(' ')[0]),
        datasets: [
          {
            label: 'Completed',
            data: teamPerformance.map((m) => m.completedTasks),
            backgroundColor: '#10b981',
            borderRadius: 6
          },
          {
            label: 'In Progress',
            data: teamPerformance.map((m) => m.inProgressTasks),
            backgroundColor: '#7c3aed',
            borderRadius: 6
          },
          {
            label: 'To Do',
            data: teamPerformance.map((m) => m.todoTasks),
            backgroundColor: '#3b82f6',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { stacked: true, grid: { display: false } },
          y: { stacked: true, beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: '#f1f5f9' } }
        },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { usePointStyle: true, padding: 14 }
          }
        }
      }
    });
  }

  function renderProjectBreakdown(projects) {
    const container = document.getElementById('projectProgressList');
    if (!projects.length) {
      container.innerHTML = '<div class="empty-state"><p>No projects created yet.</p></div>';
      return;
    }

    container.innerHTML = projects
      .slice(0, 5)
      .map(
        (p) => `
      <a href="project-details.html?id=${p._id}" class="list-item" style="flex-direction:column;align-items:stretch;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong style="font-size:0.9rem;">${escapeHtml(p.name)}</strong>
          <span style="font-size:0.8rem;font-weight:700;color:#2563eb;">${p.percentage}% (${p.completedTasks}/${p.totalTasks})</span>
        </div>
        <div class="progress-bar-track">
          <div class="progress-bar-fill" style="width:${p.percentage}%"></div>
        </div>
      </a>
    `
      )
      .join('');
  }

  function renderRecentActivities(activities) {
    const container = document.getElementById('recentActivitiesList');
    if (!activities.length) {
      container.innerHTML = '<div class="empty-state"><p>No recent activity recorded yet.</p></div>';
      return;
    }

    container.innerHTML = activities
      .map(
        (act) => `
      <div class="list-item">
        <div>
          <div style="font-size:0.86rem;">
            <strong>${escapeHtml(act.actor)}</strong> ${escapeHtml(act.description)}
          </div>
          <div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px;">
            ${formatDateTime(act.timestamp)}
          </div>
        </div>
      </div>
    `
      )
      .join('');
  }

  function renderUpcomingDeadlines(deadlines) {
    const container = document.getElementById('upcomingDeadlinesList');
    if (!deadlines.length) {
      container.innerHTML = '<div class="empty-state"><p>All tasks are completed! No pending deadlines.</p></div>';
      return;
    }

    container.innerHTML = deadlines
      .map(
        (item) => `
      <div class="list-item">
        <div>
          <div style="font-weight:600;font-size:0.88rem;">${escapeHtml(item.title)}</div>
          <div style="font-size:0.76rem;color:var(--text-muted);">
            ${escapeHtml(item.projectName)} • Assigned: ${escapeHtml(item.assignedTo)}
          </div>
        </div>
        <div style="text-align:right;flex-shrink:0;">
          ${priorityBadge(item.priority)}
          <div style="font-size:0.75rem;margin-top:4px;font-weight:600;color:${
            item.isOverdue ? '#dc2626' : '#475569'
          };">
            ${item.isOverdue ? 'Overdue: ' : 'Due: '}${formatDate(item.dueDate)}
          </div>
        </div>
      </div>
    `
      )
      .join('');
  }

  // Refresh dashboard silently when real-time notification arrives
  document.addEventListener('taskflow:notification', loadDashboard);

  await loadDashboard();
});
