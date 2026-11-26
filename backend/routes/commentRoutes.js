const express = require('express');
const { body, param } = require('express-validator');
const { getCommentsByTask, createComment } = require('../controllers/commentController');
const { protect } = require('../middleware/authMiddleware');
const { handleValidationErrors } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.get(
  '/:taskId',
  [param('taskId').isMongoId().withMessage('Invalid task ID'), handleValidationErrors],
  getCommentsByTask
);

router.post(
  '/',
  [
    body('taskId').isMongoId().withMessage('Valid task ID is required'),
    body('message').trim().isLength({ min: 1, max: 1000 }).withMessage('Comment message cannot be empty'),
    handleValidationErrors
  ],
  createComment
);

module.exports = router;
