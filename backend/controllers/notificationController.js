const Notification = require('../models/Notification');
const Task = require('../models/Task');

/**
 * Generates deadline reminder notifications once per 24 hours for tasks due within 48h or overdue.
 */
const syncDeadlineRemindersForUser = async (userId) => {
  const now = new Date();
  const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const urgentTasks = await Task.find({
    assignedTo: userId,
    status: { $ne: 'COMPLETED' },
    dueDate: { $lte: in48Hours }
  }).populate('projectId', 'name');

  for (const task of urgentTasks) {
    const existingRecent = await Notification.findOne({
      userId,
      relatedTaskId: task._id,
      type: 'deadline_reminder',
      createdAt: { $gte: twentyFourHoursAgo }
    });

    if (!existingRecent) {
      const isOverdue = new Date(task.dueDate) < now;
      const projectName = task.projectId ? task.projectId.name : 'your project';
      await Notification.create({
        userId,
        message: isOverdue
          ? `Deadline alert: "${task.title}" in ${projectName} is overdue!`
          : `Upcoming deadline: "${task.title}" in ${projectName} is due within 48 hours.`,
        type: 'deadline_reminder',
        relatedProjectId: task.projectId ? task.projectId._id : null,
        relatedTaskId: task._id
      });
    }
  }
};

/**
 * @desc    Get notifications for logged-in user (plus automatic deadline reminders)
 * @route   GET /api/notifications
 * @access  Private
 */
const getNotifications = async (req, res, next) => {
  try {
    await syncDeadlineRemindersForUser(req.user._id);

    const filter = { userId: req.user._id };
    if (req.query.unreadOnly === 'true') {
      filter.isRead = false;
    }

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(50),
      Notification.countDocuments({ userId: req.user._id, isRead: false })
    ]);

    res.status(200).json({
      success: true,
      unreadCount,
      notifications
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Mark a single notification as read
 * @route   PUT /api/notifications/:id/read
 * @access  Private
 */
const markNotificationAsRead = async (req, res, next) => {
  try {
    const notification = await Notification.findById(req.params.id);

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.'
      });
    }

    if (notification.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You cannot modify another user\'s notification.'
      });
    }

    notification.isRead = true;
    await notification.save();

    const unreadCount = await Notification.countDocuments({
      userId: req.user._id,
      isRead: false
    });

    res.status(200).json({
      success: true,
      notification,
      unreadCount
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Mark all notifications for the current user as read
 * @route   PUT /api/notifications/read-all
 * @access  Private
 */
const markAllAsRead = async (req, res, next) => {
  try {
    await Notification.updateMany({ userId: req.user._id, isRead: false }, { isRead: true });

    res.status(200).json({
      success: true,
      message: 'All notifications marked as read.',
      unreadCount: 0
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getNotifications,
  markNotificationAsRead,
  markAllAsRead
};
