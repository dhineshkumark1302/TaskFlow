const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Protects private routes by verifying the Bearer JWT token in the Authorization header.
 */
const protect = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No authentication token provided.'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication failed. User no longer exists.'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.'
    });
  }
};

/**
 * Checks whether a given user is the project owner or an assigned member of the project.
 */
const isProjectMemberOrOwner = (project, userId) => {
  if (!project || !userId) return false;
  const uid = userId.toString();
  const ownerId = (project.owner._id || project.owner).toString();
  if (ownerId === uid) return true;
  return (project.members || []).some((member) => (member._id || member).toString() === uid);
};

module.exports = {
  protect,
  isProjectMemberOrOwner
};
