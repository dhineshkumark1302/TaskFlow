const jwt = require('jsonwebtoken');

/**
 * Initializes Socket.IO connection handling with JWT user-room authentication
 * and project-room subscriptions for real-time updates.
 */
const initSocket = (io) => {
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token) {
        return next(new Error('Authentication token required for Socket.IO'));
      }
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;
      next();
    } catch (err) {
      next(new Error('Invalid Socket.IO token'));
    }
  });

  io.on('connection', (socket) => {
    const userRoom = `user:${socket.userId}`;
    socket.join(userRoom);

    // Allow client to subscribe to specific project rooms for live Kanban & comment sync
    socket.on('joinProject', (projectId) => {
      if (projectId) {
        socket.join(`project:${projectId}`);
      }
    });

    socket.on('leaveProject', (projectId) => {
      if (projectId) {
        socket.leave(`project:${projectId}`);
      }
    });

    socket.on('disconnect', () => {
      // Socket automatically leaves rooms on disconnect
    });
  });
};

/**
 * Emits a real-time event to a specific user's room.
 */
const emitToUser = (io, userId, event, payload) => {
  if (!io || !userId) return;
  io.to(`user:${userId.toString()}`).emit(event, payload);
};

/**
 * Emits a real-time event to all connected members viewing a project.
 */
const emitToProject = (io, projectId, event, payload) => {
  if (!io || !projectId) return;
  io.to(`project:${projectId.toString()}`).emit(event, payload);
};

module.exports = {
  initSocket,
  emitToUser,
  emitToProject
};
