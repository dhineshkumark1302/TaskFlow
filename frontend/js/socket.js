/**
 * Socket.IO client wrapper for real-time notifications, Kanban sync, and task comments.
 */
window.TaskFlowSocket = (function () {
  let socket = null;

  function connect() {
    if (socket || typeof io === 'undefined') return socket;
    const token = window.TaskFlowAPI.AuthStorage.getToken();
    if (!token) return null;

    socket = io(window.TaskFlowAPI.SOCKET_ORIGIN, {
      auth: { token },
      transports: ['websocket', 'polling']
    });

    socket.on('connect_error', (err) => {
      console.warn('Socket.IO connection notice:', err.message);
    });

    return socket;
  }

  function getSocket() {
    return socket || connect();
  }

  function joinProject(projectId) {
    const s = getSocket();
    if (s && projectId) {
      s.emit('joinProject', projectId);
    }
  }

  function leaveProject(projectId) {
    const s = getSocket();
    if (s && projectId) {
      s.emit('leaveProject', projectId);
    }
  }

  return {
    connect,
    getSocket,
    joinProject,
    leaveProject
  };
})();
