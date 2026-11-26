const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');

/**
 * @desc    Get all team members with their project count and assigned tasks
 * @route   GET /api/team
 * @access  Private
 */
const getTeamMembers = async (req, res, next) => {
  try {
    const users = await User.find().select('-password').sort({ name: 1 }).lean();

    const accessibleProjects = await Project.find({
      $or: [{ owner: req.user._id }, { members: req.user._id }]
    }).lean();

    const accessibleProjectIds = accessibleProjects.map((p) => p._id);

    const tasks = await Task.find({ projectId: { $in: accessibleProjectIds } })
      .populate('projectId', 'name')
      .lean();

    const now = new Date();

    const members = users.map((u) => {
      const userIdStr = u._id.toString();
      const userProjects = accessibleProjects.filter(
        (p) =>
          p.owner.toString() === userIdStr ||
          (p.members || []).some((m) => m.toString() === userIdStr)
      );

      const assignedTasks = tasks.filter(
        (t) => t.assignedTo && t.assignedTo.toString() === userIdStr
      );

      const completed = assignedTasks.filter((t) => t.status === 'COMPLETED').length;
      const inProgress = assignedTasks.filter((t) => t.status === 'IN PROGRESS').length;
      const todo = assignedTasks.filter((t) => t.status === 'TO DO').length;
      const overdue = assignedTasks.filter(
        (t) => t.status !== 'COMPLETED' && new Date(t.dueDate) < now
      ).length;

      return {
        ...u,
        projectCount: userProjects.length,
        projects: userProjects.map((p) => ({ _id: p._id, name: p.name })),
        taskStats: {
          total: assignedTasks.length,
          completed,
          inProgress,
          todo,
          overdue
        },
        assignedTasks: assignedTasks.map((t) => ({
          _id: t._id,
          title: t.title,
          status: t.status,
          priority: t.priority,
          dueDate: t.dueDate,
          projectName: t.projectId ? t.projectId.name : 'Project'
        }))
      };
    });

    res.status(200).json({
      success: true,
      count: members.length,
      members
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Add a new team member account to the workspace
 * @route   POST /api/team
 * @access  Private
 */
const addTeamMember = async (req, res, next) => {
  try {
    const { name, email, password, role, projectId } = req.body;

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'A team member with this email already exists.'
      });
    }

    const allowedRoles = ['Admin', 'Project Manager', 'Developer', 'Designer', 'Member'];
    const safeRole = allowedRoles.includes(role) ? role : 'Member';

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: password || 'Welcome123!',
      role: safeRole
    });

    // Optionally assign immediately to a project owned/accessible by requester
    if (projectId) {
      const project = await Project.findById(projectId);
      if (project) {
        const isAllowed =
          project.owner.toString() === req.user._id.toString() ||
          project.members.some((m) => m.toString() === req.user._id.toString());
        if (isAllowed && !project.members.some((m) => m.toString() === user._id.toString())) {
          project.members.push(user._id);
          await project.save();
        }
      }
    }

    res.status(201).json({
      success: true,
      message: 'Team member added successfully.',
      member: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTeamMembers,
  addTeamMember
};
