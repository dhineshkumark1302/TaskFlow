const express = require('express');
const { body, param } = require('express-validator');
const {
  getProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject
} = require('../controllers/projectController');
const { protect } = require('../middleware/authMiddleware');
const { handleValidationErrors } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(getProjects)
  .post(
    [
      body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Project name must be 2-120 characters'),
      body('description').trim().notEmpty().withMessage('Project description is required'),
      body('startDate').isISO8601().withMessage('Valid start date is required'),
      body('deadline').isISO8601().withMessage('Valid deadline date is required'),
      body('priority')
        .optional()
        .isIn(['Low', 'Medium', 'High', 'Urgent'])
        .withMessage('Priority must be Low, Medium, High, or Urgent'),
      handleValidationErrors
    ],
    createProject
  );

router
  .route('/:id')
  .get([param('id').isMongoId().withMessage('Invalid project ID'), handleValidationErrors], getProjectById)
  .put(
    [
      param('id').isMongoId().withMessage('Invalid project ID'),
      body('name').optional().trim().isLength({ min: 2, max: 120 }).withMessage('Project name must be 2-120 characters'),
      body('startDate').optional().isISO8601().withMessage('Valid start date is required'),
      body('deadline').optional().isISO8601().withMessage('Valid deadline date is required'),
      body('priority')
        .optional()
        .isIn(['Low', 'Medium', 'High', 'Urgent'])
        .withMessage('Invalid priority level'),
      handleValidationErrors
    ],
    updateProject
  )
  .delete([param('id').isMongoId().withMessage('Invalid project ID'), handleValidationErrors], deleteProject);

module.exports = router;
