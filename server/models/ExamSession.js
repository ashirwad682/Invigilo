const mongoose = require('mongoose');

const examSessionSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  testId: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true },
  attemptId: { type: String },
  sessionId: { type: String, required: true, unique: true },
  deviceInfo: { type: String },
  ipAddress: { type: String },
  active: { type: Boolean, default: true },
  status: { type: String, enum: ['ACTIVE', 'PAUSED', 'CLOSED'], default: 'ACTIVE' },
  startedAt: { type: Date, default: Date.now },
  endsAt: { type: Date },
  lastHeartbeat: { type: Date, default: Date.now }
}, { timestamps: true });

// Compound indexes for fast single active session verification
examSessionSchema.index({ studentId: 1, testId: 1 });
examSessionSchema.index({ lastHeartbeat: 1 });

module.exports = mongoose.model('ExamSession', examSessionSchema);
