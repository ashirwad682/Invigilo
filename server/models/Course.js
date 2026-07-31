const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema({
  courseName: { type: String, required: true },
  courseCode: { type: String, required: true },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute', required: true },
  departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  durationYears: { type: Number, default: 4 },
  semestersCount: { type: Number, default: 8 }
}, { timestamps: true });

module.exports = mongoose.model('Course', courseSchema);
