const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema({
  verificationId: { type: String, required: true, unique: true }, // e.g. CERT-2026-000123
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  testId: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute', required: true },
  studentName: { type: String, required: true },
  testTitle: { type: String, required: true },
  instituteName: { type: String, required: true },
  issueDate: { type: Date, default: Date.now },
  percentage: { type: Number, required: true },
  status: { 
    type: String, 
    enum: ['Pending', 'Generated', 'Awaiting Faculty Approval', 'Approved', 'Rejected', 'Issued', 'Revoked'], 
    default: 'Issued' 
  }
}, { timestamps: true });

module.exports = mongoose.model('Certificate', certificateSchema);
