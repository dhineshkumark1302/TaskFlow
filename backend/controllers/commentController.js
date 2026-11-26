const Comment = require('../models/Comment');
const Task = require('../models/Task');
const Project = require('../models/Project');
const Notification = require('../models/Notification');
const { isProjectMemberOrOwner } = require('../middleware/authMiddleware');
const { emitToProject, emitToUser } = require('../socket/socketHandler');

/**
 * @desc    Get all comments for a specific task
 * @route   GET /api/comments/:taskId
 * @access  Private (Project Member or Owner)
 */
const getCommentsByTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.taskId);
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
        message: 'You are not authorized to view comments for this task.'
      });
    }

    const comments = await Comment.find({ taskId: task._id })
      .populate('userId', 'name email role')
      .sort({ createdAt: 1 });

    res.status(200).json({
      success: true,
      count: comments.length,
      comments
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Add a comment to a task
 * @route   POST /api/comments
 * @access  Private (Project Member or Owner)
 */
const createComment = async (req, res, next) => {
  try {
    const { taskId, message } = req.body;

    const task = await Task.findById(taskId);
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
        message: 'You must be a project member to post comments on this task.'
      });
    }

    const comment = await Comment.create({
      taskId,
      userId: req.user._id,
      message: message.trim()
    });

    const populated = await Comment.findById(comment._id).populate('userId', 'name email role');

    const io = req.app.get('io');
    emitToProject(io, project._id, 'commentAdded', populated);

    // Notify task assignee and project owner (excluding commenter)
    const recipients = new Set();
    if (task.assignedTo) recipients.add(task.assignedTo.toString());
    recipients.add(project.owner.toString());
    recipients.delete(req.user._id.toString());

    for (const userId of recipients) {
      const notification = await Notification.create({
        userId,
        message: `${req.user.name} commented on "${task.title}" in ${project.name}.`,
        type: 'comment_added',
        relatedProjectId: project._id,
        relatedTaskId: task._id
      });
      emitToUser(io, userId, 'notification', notification);
    }

    res.status(201).json({
      success: true,
      message: 'Comment added successfully.',
      comment: populated
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCommentsByTask,
  createComment
};
