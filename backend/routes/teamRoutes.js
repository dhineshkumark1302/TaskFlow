const express = require('express');
const { body } = require('express-validator');
const { getTeamMembers, addTeamMember } = require('../controllers/teamController');
const { protect } = require('../middleware/authMiddleware');
const { handleValidationErrors } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(getTeamMembers)
  .post(
    [
      body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Member name must be 2-80 characters'),
      body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email address'),
      body('password')
        .optional()
        .isLength({ min: 6 })
        .withMessage('Password must be at least 6 characters'),
      handleValidationErrors
    ],
    addTeamMember
  );

module.exports = router;
