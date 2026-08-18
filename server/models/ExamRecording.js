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
  testIdStr: { type: String },
  testCode: { type: String },
  attemptId: { type: mongoose.Schema.Types.ObjectId, ref: 'TestAttempt', required: true },
  attemptIdStr: { type: String },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  facultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute' },

  studentName: { type: String, required: true },
  examName: { type: String, required: true },
  subject: { type: String, default: 'General' },

  segmentIndex: { type: Number, default: 1 },
  segmentTitle: { type: String, default: 'Segment 1' },

  startedAt: { type: Date, default: Date.now },
  endedAt: { type: Date },
  durationSeconds: { type: Number, default: 0 },

  fileName: { type: String, required: true, default: 'screen-recording.webm' },
  filePath: { type: String, required: true },
  fileSize: { type: Number, default: 0 },
  mimeType: { type: String, default: 'video/webm' },
  videoData: { type: Buffer },
  videoBase64: { type: String },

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

const ExamRecording = mongoose.model('ExamRecording', examRecordingSchema);

// Drop legacy unique index on attemptId if present in database
ExamRecording.collection.dropIndex('attemptId_1').catch(() => {});

module.exports = ExamRecording;
