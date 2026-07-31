const mongoose = require('mongoose');

const academicYearSchema = new mongoose.Schema({
  yearLabel: { type: String, required: true }, // e.g. "2026-2027"
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute', required: true },
  isCurrent: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('AcademicYear', academicYearSchema);
