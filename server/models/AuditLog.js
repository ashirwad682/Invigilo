const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  userName: { type: String },
  role: { type: String, required: true },
  action: { type: String, required: true },
  entityType: { type: String },
  entityId: { type: String },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute' },
  description: { type: String },
  ipAddress: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('AuditLog', auditLogSchema);
