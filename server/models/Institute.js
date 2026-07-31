const mongoose = require('mongoose');

const instituteSchema = new mongoose.Schema({
  instituteCode: { type: String, required: true, unique: true, uppercase: true },
  instituteName: { type: String, required: true },
  registrationNumber: { type: String },
  registrationCode: { type: String },
  email: { type: String, required: true, unique: true },
  phone: { type: String },
  contactNumber: { type: String },
  address: { type: String },
  city: { type: String },
  state: { type: String },
  pinCode: { type: String },
  website: { type: String },
  logoUrl: { type: String },
  profilePhotoUrl: { type: String },
  directorName: { type: String },
  headName: { type: String },
  establishedYear: { type: String },
  description: { type: String },
  bio: { type: String },
  contactPerson: { type: String },
  authorizedPerson: { type: String },
  status: { type: String, enum: ['Pending', 'Active', 'Suspended', 'Rejected', 'Blocked', 'Deactivated'], default: 'Active' },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

module.exports = mongoose.model('Institute', instituteSchema);
