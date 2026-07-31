const mongoose = require('mongoose');

const facultySchema = new mongoose.Schema({
  facultyIdCode: { type: String, required: true, unique: true },
  employeeId: { type: String, required: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  phone: { type: String },
  contactNumber: { type: String },
  address: { type: String },
  bio: { type: String },
  profilePhotoUrl: { type: String },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute' },
  department: { type: String, required: true },
  designation: { type: String, default: 'Assistant Professor' },
  qualification: { type: String },
  specialization: { type: String },
  experience: { type: String },
  subject: { type: String },
  course: { type: String },
  academicYear: { type: String },
  semester: { type: String },
  status: { type: String, enum: ['Pending', 'Active', 'Suspended', 'Blocked', 'Deactivated'], default: 'Active' },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

module.exports = mongoose.model('Faculty', facultySchema);
