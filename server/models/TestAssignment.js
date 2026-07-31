const mongoose = require('mongoose');

const testAssignmentSchema = new mongoose.Schema({
  testId: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute', required: true },
  department: { type: String },
  course: { type: String },
  academicYear: { type: String },
  semester: { type: String },
  section: { type: String },
  studentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }]
}, { timestamps: true });

module.exports = mongoose.model('TestAssignment', testAssignmentSchema);
