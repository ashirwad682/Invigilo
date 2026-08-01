const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['STUDENT', 'FACULTY', 'INSTITUTE', 'ADMIN'], required: true },
  status: { type: String, enum: ['Pending', 'Active', 'Suspended', 'Blocked', 'Deactivated', 'Rejected'], default: 'Active' },
  phone: { type: String },
  contactNumber: { type: String },
  address: { type: String },
  bio: { type: String },
  profilePhotoUrl: { type: String },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute' },
  departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
  academicYear: { type: String },
  semester: { type: String },
  section: { type: String },
  studentIdStr: { type: String },
  facultyIdStr: { type: String },
  instituteIdStr: { type: String },
  // Student Specific
  collegeName: { type: String },
  course: { type: String },
  year: { type: String },
  cgpa: { type: Number }, // STRICTLY STUDENT ONLY
  // Faculty Specific
  department: { type: String },
  designation: { type: String },
  qualification: { type: String },
  specialization: { type: String },
  experience: { type: String },
  subject: { type: String },
  employeeId: { type: String },
  // Institute Specific
  instituteName: { type: String },
  website: { type: String },
  registrationCode: { type: String },
  directorName: { type: String },
  establishedYear: { type: String },
  description: { type: String },
  // Admin Specific
  adminTitle: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
