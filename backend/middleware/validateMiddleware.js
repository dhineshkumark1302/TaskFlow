const { validationResult } = require('express-validator');

/**
 * Middleware that checks express-validator results and returns structured 400 errors.
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formatted = errors.array().map((err) => ({
      field: err.path,
      message: err.msg
    }));
    return res.status(400).json({
      success: false,
      message: formatted[0].message,
      errors: formatted
    });
  }
  next();
};

module.exports = { handleValidationErrors };
