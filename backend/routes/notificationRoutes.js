const express = require('express');
const { param } = require('express-validator');
const {
  getNotifications,
  markNotificationAsRead,
  markAllAsRead
} = require('../controllers/notificationController');
const { protect } = require('../middleware/authMiddleware');
const { handleValidationErrors } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getNotifications);
router.put('/read-all', markAllAsRead);
router.put(
  '/:id/read',
  [param('id').isMongoId().withMessage('Invalid notification ID'), handleValidationErrors],
  markNotificationAsRead
);

module.exports = router;
