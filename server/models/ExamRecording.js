const mongoose = require('mongoose');

const proctoringSummarySchema = new mongoose.Schema({
  fullscreenExits: { type: Number, default: 0 },
  tabSwitches: { type: Number, default: 0 },
  faceWarnings: { type: Number, default: 0 },
  multipleFaceWarnings: { type: Number, default: 0 },
  suspiciousEvents: { type: Number, default: 0 }
}, { _id: false });

const facultyReviewSchema = new mongoose.Schema({
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  reviewedByName: { type: String },
  reviewStatus: {
    type: String,
    enum: ['no_issue', 'minor_violation', 'suspicious_activity', 'confirmed_violation', 'pending'],
    default: 'pending'
  },
  remarks: { type: String, default: '' },
  reviewedAt: { type: Date }
}, { _id: false });

const examRecordingSchema = new mongoose.Schema({
  examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true },
  attemptId: { type: mongoose.Schema.Types.ObjectId, ref: 'TestAttempt', required: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  facultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute' },

  studentName: { type: String, required: true },
  examName: { type: String, required: true },
  subject: { type: String, default: 'General' },

  startedAt: { type: Date, default: Date.now },
  endedAt: { type: Date },
  durationSeconds: { type: Number, default: 0 },

  fileName: { type: String, required: true, default: 'screen-recording.webm' },
  filePath: { type: String, required: true },
  fileSize: { type: Number, default: 0 },
  mimeType: { type: String, default: 'video/webm' },

  recordingStatus: {
    type: String,
    enum: ['completed', 'processing', 'failed'],
    default: 'completed'
  },

  proctoringStatus: {
    type: String,
    enum: ['Normal', 'Warning', 'Suspicious', 'Terminated'],
    default: 'Normal'
  },

  proctoringSummary: {
    type: proctoringSummarySchema,
    default: () => ({})
  },

  review: {
    type: facultyReviewSchema,
    default: () => ({})
  }
}, { timestamps: true });

examRecordingSchema.index({ attemptId: 1 }, { unique: true });
examRecordingSchema.index({ examId: 1, studentId: 1 });
examRecordingSchema.index({ instituteId: 1 });

module.exports = mongoose.model('ExamRecording', examRecordingSchema);
