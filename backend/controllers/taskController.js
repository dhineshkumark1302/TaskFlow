const Project = require('../models/Project');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const { isProjectMemberOrOwner } = require('../middleware/authMiddleware');
const { emitToUser, emitToProject } = require('../socket/socketHandler');

/**
 * Helper to persist and broadcast a real-time notification.
 */
const createTaskNotification = async (io, { userId, message, type, projectId, taskId }) => {
  if (!userId) return null;
  const notification = await Notification.create({
    userId,
    message,
    type,
    relatedProjectId: projectId,
    relatedTaskId: taskId
  });
  emitToUser(io, userId, 'notification', notification);
  return notification;
};

/**
 * @desc    Get tasks across user's accessible projects with search, filter, and sorting
 * @route   GET /api/tasks
 * @access  Private
 */
const getTasks = async (req, res, next) => {
  try {
    const { projectId, search, status, priority, assignedTo, sort } = req.query;

    // Restrict tasks strictly to projects the user owns or belongs to
    const accessibleProjects = await Project.find({
      $or: [{ owner: req.user._id }, { members: req.user._id }]
    }).select('_id');

    const accessibleProjectIds = accessibleProjects.map((p) => p._id.toString());

    const query = {};
    if (projectId) {
      if (!accessibleProjectIds.includes(projectId)) {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to view tasks for this project.'
        });
      }
      query.projectId = projectId;
    } else {
      query.projectId = { $in: accessibleProjectIds };
    }

    if (status && ['TO DO', 'IN PROGRESS', 'COMPLETED'].includes(status)) {
      query.status = status;
    }

    if (priority && ['Low', 'Medium', 'High', 'Urgent'].includes(priority)) {
      query.priority = priority;
    }

    if (assignedTo) {
      if (assignedTo === 'unassigned') {
        query.assignedTo = null;
      } else {
        query.assignedTo = assignedTo;
      }
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ title: regex }, { description: regex }];
    }

    let sortObj = { createdAt: -1 };
    if (sort === 'dueDate' || sort === 'dueDateAsc') {
      sortObj = { dueDate: 1 };
    } else if (sort === 'dueDateDesc') {
      sortObj = { dueDate: -1 };
    } else if (sort === 'priority') {
      sortObj = { dueDate: 1, createdAt: -1 };
    }

    const tasks = await Task.find(query)
      .populate('projectId', 'name priority deadline')
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email')
      .sort(sortObj);

    res.status(200).json({
      success: true,
      count: tasks.length,
      tasks
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new task in a project
 * @route   POST /api/tasks
 * @access  Private (Project Member or Owner)
 */
const createTask = async (req, res, next) => {
  try {
    const { title, description, projectId, assignedTo, priority, status, startDate, dueDate } = req.body;

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Target project not found.'
      });
    }

    if (!isProjectMemberOrOwner(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You must be a member of this project to create tasks.'
      });
    }

    const taskStart = startDate ? new Date(startDate) : new Date();
    if (new Date(dueDate) < taskStart) {
      return res.status(400).json({
        success: false,
        message: 'Due date cannot be earlier than start date.'
      });
    }

    // If assignee is not yet in project members, automatically add them to project members
    if (assignedTo && !isProjectMemberOrOwner(project, assignedTo)) {
      project.members.push(assignedTo);
      await project.save();
    }

    const task = await Task.create({
      title: title.trim(),
      description: description ? description.trim() : '',
      projectId,
      assignedTo: assignedTo || null,
      createdBy: req.user._id,
      priority: priority || 'Medium',
      status: status || 'TO DO',
      startDate: taskStart,
      dueDate
    });

    const populated = await Task.findById(task._id)
      .populate('projectId', 'name priority deadline')
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email');

    const io = req.app.get('io');
    emitToProject(io, project._id, 'taskCreated', populated);

    if (assignedTo && assignedTo.toString() !== req.user._id.toString()) {
      await createTaskNotification(io, {
        userId: assignedTo,
        message: `${req.user.name} assigned you to "${task.title}" in ${project.name}.`,
        type: 'task_assigned',
        projectId: project._id,
        taskId: task._id
      });
    }

    res.status(201).json({
      success: true,
      message: 'Task created successfully.',
      task: populated
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single task details
 * @route   GET /api/tasks/:id
 * @access  Private (Project Member or Owner)
 */
const getTaskById = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id)
      .populate('projectId', 'name priority deadline owner members')
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found.'
      });
    }

    if (!isProjectMemberOrOwner(task.projectId, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to view this task.'
      });
    }

    res.status(200).json({
      success: true,
      task
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update task details, status (Kanban drag-and-drop), or assignee
 * @route   PUT /api/tasks/:id
 * @access  Private (Project Member or Owner)
 */
const updateTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found.'
      });
    }

    const project = await Project.findById(task.projectId);
    if (!project || !isProjectMemberOrOwner(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized: you must be a member of the project to update this task.'
      });
    }

    const previousStatus = task.status;
    const previousAssignee = task.assignedTo ? task.assignedTo.toString() : null;

    const { title, description, assignedTo, priority, status, startDate, dueDate } = req.body;

    if (title !== undefined) task.title = title.trim();
    if (description !== undefined) task.description = description.trim();
    if (priority !== undefined) task.priority = priority;
    if (status !== undefined) task.status = status;
    if (startDate !== undefined) task.startDate = startDate;
    if (dueDate !== undefined) task.dueDate = dueDate;

    if (assignedTo !== undefined) {
      task.assignedTo = assignedTo || null;
      if (assignedTo && !isProjectMemberOrOwner(project, assignedTo)) {
        project.members.push(assignedTo);
        await project.save();
      }
    }

    if (task.startDate && task.dueDate && new Date(task.dueDate) < new Date(task.startDate)) {
      return res.status(400).json({
        success: false,
        message: 'Due date cannot be earlier than start date.'
      });
    }

    await task.save();

    const populated = await Task.findById(task._id)
      .populate('projectId', 'name priority deadline')
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email');

    const io = req.app.get('io');
    emitToProject(io, project._id, 'taskUpdated', populated);

    // Notify newly assigned user
    const nextAssignee = task.assignedTo ? task.assignedTo._id.toString() : null;
    if (nextAssignee && nextAssignee !== previousAssignee && nextAssignee !== req.user._id.toString()) {
      await createTaskNotification(io, {
        userId: nextAssignee,
        message: `${req.user.name} assigned you to "${task.title}" in ${project.name}.`,
        type: 'task_assigned',
        projectId: project._id,
        taskId: task._id
      });
    }

    // Notify project owner when task moves to COMPLETED
    if (previousStatus !== 'COMPLETED' && task.status === 'COMPLETED') {
      const recipients = new Set([project.owner.toString(), task.createdBy.toString()]);
      recipients.delete(req.user._id.toString());

      for (const recipientId of recipients) {
        await createTaskNotification(io, {
          userId: recipientId,
          message: `${req.user.name} marked "${task.title}" as COMPLETED in ${project.name}.`,
          type: 'task_completed',
          projectId: project._id,
          taskId: task._id
        });
      }
    }

    res.status(200).json({
      success: true,
      message: 'Task updated successfully.',
      task: populated
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a task and its comments
 * @route   DELETE /api/tasks/:id
 * @access  Private (Project Member or Owner)
 */
const deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found.'
      });
    }

    const project = await Project.findById(task.projectId);
    if (!project || !isProjectMemberOrOwner(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized: you cannot delete tasks in this project.'
      });
    }

    await Promise.all([
      Comment.deleteMany({ taskId: task._id }),
      Notification.deleteMany({ relatedTaskId: task._id }),
      Task.deleteOne({ _id: task._id })
    ]);

    const io = req.app.get('io');
    emitToProject(io, project._id, 'taskDeleted', { _id: task._id, projectId: project._id });

    res.status(200).json({
      success: true,
      message: 'Task deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTasks,
  createTask,
  getTaskById,
  updateTask,
  deleteTask
};
