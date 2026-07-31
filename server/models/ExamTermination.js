const mongoose = require('mongoose');

const examTerminationSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  testId: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true },
  attemptId: { type: String, required: true },
  terminatedBy: { type: String, required: true },
  terminatedByRole: { type: String, required: true },
  reason: { type: String, required: true },
  timestamp: { type: Date, default: Date.now }
}, { timestamps: true });

examTerminationSchema.index({ attemptId: 1, studentId: 1 });

module.exports = mongoose.model('ExamTermination', examTerminationSchema);
