const Project = require('../models/Project');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const { isProjectMemberOrOwner } = require('../middleware/authMiddleware');
const { emitToUser } = require('../socket/socketHandler');

/**
 * Helper to create a notification document and push it via Socket.IO.
 */
const sendNotification = async (io, { userId, message, type, relatedProjectId = null, relatedTaskId = null }) => {
  if (!userId) return null;
  const notification = await Notification.create({
    userId,
    message,
    type,
    relatedProjectId,
    relatedTaskId
  });
  emitToUser(io, userId, 'notification', notification);
  return notification;
};

/**
 * @desc    Get all projects where the logged-in user is owner or member
 * @route   GET /api/projects
 * @access  Private
 */
const getProjects = async (req, res, next) => {
  try {
    const { search, priority } = req.query;

    const query = {
      $or: [{ owner: req.user._id }, { members: req.user._id }]
    };

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$and = [{ $or: [{ name: regex }, { description: regex }] }];
    }

    if (priority && ['Low', 'Medium', 'High', 'Urgent'].includes(priority)) {
      query.priority = priority;
    }

    const projects = await Project.find(query)
      .populate('owner', 'name email role')
      .populate('members', 'name email role')
      .sort({ createdAt: -1 })
      .lean();

    const projectIds = projects.map((p) => p._id);
    const tasks = await Task.find({ projectId: { $in: projectIds } }).lean();

    const enrichedProjects = projects.map((project) => {
      const projectTasks = tasks.filter((t) => t.projectId.toString() === project._id.toString());
      const totalTasks = projectTasks.length;
      const completedTasks = projectTasks.filter((t) => t.status === 'COMPLETED').length;
      const inProgressTasks = projectTasks.filter((t) => t.status === 'IN PROGRESS').length;
      const todoTasks = projectTasks.filter((t) => t.status === 'TO DO').length;
      const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      return {
        ...project,
        stats: {
          totalTasks,
          completedTasks,
          inProgressTasks,
          todoTasks,
          progress
        }
      };
    });

    res.status(200).json({
      success: true,
      count: enrichedProjects.length,
      projects: enrichedProjects
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new project
 * @route   POST /api/projects
 * @access  Private
 */
const createProject = async (req, res, next) => {
  try {
    const { name, description, startDate, deadline, priority, members } = req.body;

    if (new Date(deadline) < new Date(startDate)) {
      return res.status(400).json({
        success: false,
        message: 'Project deadline cannot be earlier than start date.'
      });
    }

    // Always include owner in members list without duplicates
    const memberSet = new Set([req.user._id.toString()]);
    if (Array.isArray(members)) {
      members.forEach((id) => {
        if (id) memberSet.add(id.toString());
      });
    }

    const project = await Project.create({
      name: name.trim(),
      description: description.trim(),
      startDate,
      deadline,
      priority: priority || 'Medium',
      owner: req.user._id,
      members: Array.from(memberSet)
    });

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email role')
      .populate('members', 'name email role');

    const io = req.app.get('io');
    for (const memberId of memberSet) {
      if (memberId !== req.user._id.toString()) {
        await sendNotification(io, {
          userId: memberId,
          message: `${req.user.name} added you to project "${project.name}".`,
          type: 'project_update',
          relatedProjectId: project._id
        });
      }
    }

    res.status(201).json({
      success: true,
      message: 'Project created successfully.',
      project: populated
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single project details with tasks and progress
 * @route   GET /api/projects/:id
 * @access  Private
 */
const getProjectById = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('owner', 'name email role')
      .populate('members', 'name email role');

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found.'
      });
    }

    if (!isProjectMemberOrOwner(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view this project.'
      });
    }

    const tasks = await Task.find({ projectId: project._id })
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === 'COMPLETED').length;
    const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    res.status(200).json({
      success: true,
      project: {
        ...project.toObject(),
        stats: {
          totalTasks,
          completedTasks,
          inProgressTasks: tasks.filter((t) => t.status === 'IN PROGRESS').length,
          todoTasks: tasks.filter((t) => t.status === 'TO DO').length,
          progress
        }
      },
      tasks
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a project (details or members)
 * @route   PUT /api/projects/:id
 * @access  Private (Project Owner or Project Member with Manager/Admin role)
 */
const updateProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found.'
      });
    }

    if (!isProjectMemberOrOwner(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update this project.'
      });
    }

    const isOwner = project.owner.toString() === req.user._id.toString();
    const isPrivileged = ['Admin', 'Project Manager'].includes(req.user.role);
    if (!isOwner && !isPrivileged) {
      return res.status(403).json({
        success: false,
        message: 'Only the project owner or a Project Manager/Admin can edit project settings.'
      });
    }

    const { name, description, startDate, deadline, priority, members } = req.body;

    const nextStart = startDate ? new Date(startDate) : project.startDate;
    const nextDeadline = deadline ? new Date(deadline) : project.deadline;
    if (nextDeadline < nextStart) {
      return res.status(400).json({
        success: false,
        message: 'Project deadline cannot be earlier than start date.'
      });
    }

    const previousMembers = new Set(project.members.map((m) => m.toString()));

    if (name !== undefined) project.name = name.trim();
    if (description !== undefined) project.description = description.trim();
    if (startDate !== undefined) project.startDate = startDate;
    if (deadline !== undefined) project.deadline = deadline;
    if (priority !== undefined) project.priority = priority;

    let newlyAddedMembers = [];
    if (Array.isArray(members)) {
      const updatedSet = new Set([project.owner.toString()]);
      members.forEach((id) => {
        if (id) updatedSet.add(id.toString());
      });
      newlyAddedMembers = Array.from(updatedSet).filter((id) => !previousMembers.has(id));
      project.members = Array.from(updatedSet);
    }

    await project.save();

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email role')
      .populate('members', 'name email role');

    const io = req.app.get('io');

    // Notify newly added members
    for (const memberId of newlyAddedMembers) {
      if (memberId !== req.user._id.toString()) {
        await sendNotification(io, {
          userId: memberId,
          message: `${req.user.name} added you to project "${project.name}".`,
          type: 'project_update',
          relatedProjectId: project._id
        });
      }
    }

    // Notify existing members of project update
    for (const member of project.members) {
      const memberId = member.toString();
      if (memberId !== req.user._id.toString() && !newlyAddedMembers.includes(memberId)) {
        await sendNotification(io, {
          userId: memberId,
          message: `${req.user.name} updated project "${project.name}".`,
          type: 'project_update',
          relatedProjectId: project._id
        });
      }
    }

    res.status(200).json({
      success: true,
      message: 'Project updated successfully.',
      project: populated
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a project and all its associated tasks and comments
 * @route   DELETE /api/projects/:id
 * @access  Private (Project Owner or Admin member)
 */
const deleteProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found.'
      });
    }

    const isOwner = project.owner.toString() === req.user._id.toString();
    const isAdminMember = isProjectMemberOrOwner(project, req.user._id) && req.user.role === 'Admin';

    if (!isOwner && !isAdminMember) {
      return res.status(403).json({
        success: false,
        message: 'Only the project owner can delete this project.'
      });
    }

    const tasks = await Task.find({ projectId: project._id }).select('_id');
    const taskIds = tasks.map((t) => t._id);

    await Promise.all([
      Comment.deleteMany({ taskId: { $in: taskIds } }),
      Task.deleteMany({ projectId: project._id }),
      Notification.deleteMany({ relatedProjectId: project._id }),
      Project.deleteOne({ _id: project._id })
    ]);

    res.status(200).json({
      success: true,
      message: 'Project and all related tasks deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject
};
