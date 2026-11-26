const express = require('express');
const { body, param } = require('express-validator');
const {
  getTasks,
  createTask,
  getTaskById,
  updateTask,
  deleteTask
} = require('../controllers/taskController');
const { protect } = require('../middleware/authMiddleware');
const { handleValidationErrors } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(getTasks)
  .post(
    [
      body('title').trim().isLength({ min: 2, max: 150 }).withMessage('Task title must be 2-150 characters'),
      body('projectId').isMongoId().withMessage('Valid project ID is required'),
      body('dueDate').isISO8601().withMessage('Valid due date is required'),
      body('startDate').optional().isISO8601().withMessage('Valid start date is required'),
      body('priority')
        .optional()
        .isIn(['Low', 'Medium', 'High', 'Urgent'])
        .withMessage('Priority must be Low, Medium, High, or Urgent'),
      body('status')
        .optional()
        .isIn(['TO DO', 'IN PROGRESS', 'COMPLETED'])
        .withMessage('Status must be TO DO, IN PROGRESS, or COMPLETED'),
      handleValidationErrors
    ],
    createTask
  );

router
  .route('/:id')
  .get([param('id').isMongoId().withMessage('Invalid task ID'), handleValidationErrors], getTaskById)
  .put(
    [
      param('id').isMongoId().withMessage('Invalid task ID'),
      body('title').optional().trim().isLength({ min: 2, max: 150 }).withMessage('Task title must be 2-150 characters'),
      body('priority')
        .optional()
        .isIn(['Low', 'Medium', 'High', 'Urgent'])
        .withMessage('Invalid priority level'),
      body('status')
        .optional()
        .isIn(['TO DO', 'IN PROGRESS', 'COMPLETED'])
        .withMessage('Status must be TO DO, IN PROGRESS, or COMPLETED'),
      body('dueDate').optional().isISO8601().withMessage('Valid due date is required'),
      handleValidationErrors
    ],
    updateTask
  )
  .delete([param('id').isMongoId().withMessage('Invalid task ID'), handleValidationErrors], deleteTask);

module.exports = router;
