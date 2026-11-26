const Project = require('../models/Project');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const User = require('../models/User');

/**
 * @desc    Get dashboard summary metrics, Chart.js datasets, recent activities, and upcoming deadlines
 * @route   GET /api/analytics
 * @access  Private
 */
const getAnalytics = async (req, res, next) => {
  try {
    const projects = await Project.find({
      $or: [{ owner: req.user._id }, { members: req.user._id }]
    })
      .populate('members', 'name email role')
      .sort({ createdAt: -1 })
      .lean();

    const projectIds = projects.map((p) => p._id);

    const tasks = await Task.find({ projectId: { $in: projectIds } })
      .populate('projectId', 'name')
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 })
      .lean();

    const now = new Date();
    const totalProjects = projects.length;
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === 'COMPLETED').length;
    const pendingTasks = tasks.filter((t) => t.status === 'TO DO').length;
    const inProgressTasks = tasks.filter((t) => t.status === 'IN PROGRESS').length;
    const overdueTasks = tasks.filter(
      (t) => t.status !== 'COMPLETED' && new Date(t.dueDate) < now
    ).length;

    const completionPercentage =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    // Project progress dataset
    const projectProgress = projects.map((project) => {
      const pTasks = tasks.filter((t) => t.projectId._id.toString() === project._id.toString());
      const total = pTasks.length;
      const completed = pTasks.filter((t) => t.status === 'COMPLETED').length;
      const inProgress = pTasks.filter((t) => t.status === 'IN PROGRESS').length;
      const todo = pTasks.filter((t) => t.status === 'TO DO').length;
      const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

      return {
        _id: project._id,
        name: project.name,
        priority: project.priority,
        deadline: project.deadline,
        totalTasks: total,
        completedTasks: completed,
        inProgressTasks: inProgress,
        todoTasks: todo,
        percentage
      };
    });

    // Priority distribution dataset
    const priorityDistribution = {
      Low: tasks.filter((t) => t.priority === 'Low').length,
      Medium: tasks.filter((t) => t.priority === 'Medium').length,
      High: tasks.filter((t) => t.priority === 'High').length,
      Urgent: tasks.filter((t) => t.priority === 'Urgent').length
    };

    // Team performance dataset across users involved in these projects or all users
    const memberMap = new Map();
    const allUsers = await User.find().select('name role').lean();
    allUsers.forEach((u) => {
      memberMap.set(u._id.toString(), {
        _id: u._id,
        name: u.name,
        role: u.role,
        totalTasks: 0,
        completedTasks: 0,
        inProgressTasks: 0,
        todoTasks: 0,
        completionRate: 0
      });
    });

    tasks.forEach((task) => {
      if (task.assignedTo) {
        const key = task.assignedTo._id.toString();
        const entry = memberMap.get(key);
        if (entry) {
          entry.totalTasks += 1;
          if (task.status === 'COMPLETED') entry.completedTasks += 1;
          else if (task.status === 'IN PROGRESS') entry.inProgressTasks += 1;
          else entry.todoTasks += 1;
        }
      }
    });

    const teamPerformance = Array.from(memberMap.values())
      .filter((m) => m.totalTasks > 0)
      .map((m) => ({
        ...m,
        completionRate: m.totalTasks > 0 ? Math.round((m.completedTasks / m.totalTasks) * 100) : 0
      }))
      .sort((a, b) => b.completedTasks - a.completedTasks);

    // Recent activities from latest tasks & comments
    const taskIds = tasks.map((t) => t._id);
    const recentComments = await Comment.find({ taskId: { $in: taskIds } })
      .populate('userId', 'name')
      .populate('taskId', 'title')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    const taskActivities = tasks.slice(0, 6).map((t) => ({
      type: t.status === 'COMPLETED' ? 'task_completed' : 'task_created',
      actor: t.createdBy ? t.createdBy.name : 'Team Member',
      description:
        t.status === 'COMPLETED'
          ? `completed "${t.title}" in ${t.projectId ? t.projectId.name : 'Project'}`
          : `added "${t.title}" (${t.status}) in ${t.projectId ? t.projectId.name : 'Project'}`,
      timestamp: t.createdAt
    }));

    const commentActivities = recentComments.map((c) => ({
      type: 'comment',
      actor: c.userId ? c.userId.name : 'Team Member',
      description: `commented on "${c.taskId ? c.taskId.title : 'a task'}": "${c.message.slice(0, 55)}${
        c.message.length > 55 ? '...' : ''
      }"`,
      timestamp: c.createdAt
    }));

    const recentActivities = [...taskActivities, ...commentActivities]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 8);

    // Upcoming deadlines (non-completed tasks sorted by dueDate ascending)
    const upcomingDeadlines = tasks
      .filter((t) => t.status !== 'COMPLETED')
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
      .slice(0, 8)
      .map((t) => ({
        _id: t._id,
        title: t.title,
        projectName: t.projectId ? t.projectId.name : 'Project',
        projectId: t.projectId ? t.projectId._id : null,
        assignedTo: t.assignedTo ? t.assignedTo.name : 'Unassigned',
        priority: t.priority,
        status: t.status,
        dueDate: t.dueDate,
        isOverdue: new Date(t.dueDate) < now
      }));

    res.status(200).json({
      success: true,
      summary: {
        totalProjects,
        totalTasks,
        completedTasks,
        pendingTasks,
        inProgressTasks,
        overdueTasks,
        completionPercentage
      },
      projectProgress,
      priorityDistribution,
      teamPerformance,
      recentActivities,
      upcomingDeadlines
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAnalytics
};
