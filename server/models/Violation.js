const mongoose = require('mongoose');

const violationSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  testId: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true },
  attemptId: { type: String, required: true },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute', required: true },
  eventType: { 
    type: String, 
    enum: [
      'FULLSCREEN_EXIT', 
      'ESCAPE_KEY_EXIT_FULLSCREEN',
      'TAB_SWITCH', 
      'FOCUS_LOST', 
      'WINDOW_BLUR',
      'SECURITY_VIOLATION',
      'CAMERA_DISCONNECTED', 
      'MIC_DISCONNECTED', 
      'MICROPHONE_DISCONNECTED',
      'SCREEN_SHARE_STOPPED', 
      'MULTIPLE_LOGIN',
      'MULTIPLE_SESSION'
    ], 
    required: true 
  },
  severity: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], default: 'MEDIUM' },
  description: { type: String },
  automaticAction: { type: String },
  facultyAction: { type: String },
  instituteAction: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Violation', violationSchema);
