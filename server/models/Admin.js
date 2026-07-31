const mongoose = require('mongoose');

const adminSchema = new mongoose.Schema({
  keyHash: { type: String, required: true },
  name: { type: String, default: 'System Super Admin' },
  email: { type: String, default: 'admin@examshield.com' },
  role: { type: String, default: 'ADMIN' },
  settings: {
    allowSelfRegistration: { type: Boolean, default: true },
    requireInstituteApprovalForTests: { type: Boolean, default: true },
    maxConcurrentExams: { type: Number, default: 500 }
  }
}, { timestamps: true });

module.exports = mongoose.model('Admin', adminSchema);
