const TestAttempt = require('../models/TestAttempt');
const mongoose = require('mongoose');

const setupProctoringSocket = (io) => {
  io.on('connection', (socket) => {
    console.log(`[Socket.IO] New client connected: ${socket.id}`);

    // Join room (e.g. attempt-specific room)
    socket.on('join-room', ({ roomId, role, userName }) => {
      socket.join(roomId);
      console.log(`[Socket.IO] ${userName} (${role}) joined room: ${roomId}`);
      socket.to(roomId).emit('user-joined', { socketId: socket.id, role, userName });
    });

    // Chat Message Relay (Student <-> Faculty)
    socket.on('send-chat', async ({ attemptId, sender, senderRole, message, image }) => {
      const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const chatPayload = {
        attemptId,
        sender,
        senderRole,
        message,
        image,
        timestamp
      };

      io.emit(`chat-${attemptId}`, chatPayload);
      io.emit('global-chat-message', chatPayload);

      try {
        const isObjectId = mongoose.Types.ObjectId.isValid(attemptId);
        const attemptDoc = await TestAttempt.findOne({
          $or: [
            { attemptId },
            ...(isObjectId ? [{ _id: attemptId }] : [])
          ]
        });

        if (attemptDoc) {
          if (attemptDoc.attemptId && attemptDoc.attemptId !== attemptId) {
            io.emit(`chat-${attemptDoc.attemptId}`, chatPayload);
          }
          if (attemptDoc._id && attemptDoc._id.toString() !== attemptId) {
            io.emit(`chat-${attemptDoc._id.toString()}`, chatPayload);
          }
          await TestAttempt.updateOne(
            { _id: attemptDoc._id },
            { $push: { chatMessages: { sender, senderRole, message, image, timestamp } } }
          );
        }
      } catch (err) {
        console.error('[Chat Persist Warning]', err.message);
      }
    });

    // Proctoring violation alert broadcast
    socket.on('proctor-violation', (payload) => {
      io.to(payload.roomId).emit('student-violation-alert', payload);
    });

    // Real-time warning push to student
    socket.on('send-warning', ({ attemptId, warningMessage }) => {
      io.emit(`warning-${attemptId}`, { warningMessage });
    });

    // Faculty terminate exam command
    socket.on('push-termination', ({ attemptId, reason }) => {
      io.emit(`terminate-${attemptId}`, { reason });
      // Broadcast globally so all faculty proctoring dashboards update instantly
      io.emit('student-terminated', { attemptId, _id: attemptId, reason });
    });

    // Student session ended (submitted or auto-submitted)
    socket.on('student-exam-submitted', ({ attemptId }) => {
      io.emit('student-submitted', { attemptId });
    });

    // Faculty resume / restart student exam
    socket.on('resume-student-exam', ({ attemptId }) => {
      console.log(`[Socket.IO] Resuming student exam: ${attemptId}`);
      io.emit(`resume-exam-${attemptId}`, { attemptId, message: 'Faculty authorized exam resumption.' });
    });

    // ── Screen Share Live Stream (Canvas Frame Relay) ──────────────────
    socket.on('screen-frame', (payload) => {
      if (payload.attemptId) {
        socket.broadcast.emit(`screen-frame-${payload.attemptId}`, payload);
      }
      if (payload._id) {
        socket.broadcast.emit(`screen-frame-${payload._id}`, payload);
      }
      socket.broadcast.emit('global-screen-frame', payload);
    });

    // Faculty signals it is ready to watch a specific student's stream
    socket.on('faculty-watch', ({ attemptId }) => {
      socket.broadcast.emit(`start-stream-${attemptId}`, { attemptId });
      socket.broadcast.emit('global-start-stream', { attemptId });
    });

    // Faculty stops watching (saves bandwidth)
    socket.on('faculty-unwatch', ({ attemptId }) => {
      socket.broadcast.emit(`stop-stream-${attemptId}`, { attemptId });
    });

    socket.on('disconnect', () => {
      console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
    });
  });
};

module.exports = setupProctoringSocket;
