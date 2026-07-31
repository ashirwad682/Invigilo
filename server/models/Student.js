const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  studentIdCode: { type: String, required: true, unique: true },
  enrollmentNumber: { type: String, required: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  phone: { type: String },
  contactNumber: { type: String },
  address: { type: String },
  bio: { type: String },
  profilePhotoUrl: { type: String },
  collegeName: { type: String },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute' },
  department: { type: String, required: true },
  course: { type: String, required: true },
  academicYear: { type: String, required: true },
  year: { type: String },
  semester: { type: String, required: true },
  cgpa: { type: Number }, // ONLY for Students
  section: { type: String, default: 'A' },
  status: { type: String, enum: ['Pending', 'Active', 'Suspended', 'Blocked', 'Deactivated'], default: 'Active' },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

module.exports = mongoose.model('Student', studentSchema);
