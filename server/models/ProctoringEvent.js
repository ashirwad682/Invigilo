const mongoose = require('mongoose');

const proctoringEventSchema = new mongoose.Schema({
  attemptId: { type: String, required: true, index: true },
  testId: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true, index: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute' },
  
  eventType: {
    type: String,
    enum: [
      'FULLSCREEN_EXIT',
      'SCREEN_SHARE_STOPPED',
      'CAMERA_DISCONNECTED',
      'MICROPHONE_DISCONNECTED',
      'TAB_SWITCH',
      'WINDOW_BLUR',
      'MULTIPLE_SESSION',
      'NETWORK_DISCONNECTED',
      'SESSION_EXPIRED',
      'BROWSER_PERMISSION_REVOKED',
      'UNAUTHORIZED_RECONNECT'
    ],
    required: true
  },

  severity: {
    type: String,
    enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
    default: 'CRITICAL'
  },

  detectedAt: { type: Date, default: Date.now },
  serverTime: { type: Date, default: Date.now },
  
  metadata: { type: Object, default: {} },

  automaticAction: {
    type: String,
    enum: ['TERMINATE', 'WARN', 'LOG', 'BLOCK'],
    default: 'TERMINATE'
  }
}, { timestamps: true });

proctoringEventSchema.index({ testId: 1, studentId: 1 });

module.exports = mongoose.model('ProctoringEvent', proctoringEventSchema);
