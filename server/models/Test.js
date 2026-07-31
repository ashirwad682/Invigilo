const mongoose = require('mongoose');

const testSchema = new mongoose.Schema({
  testName: { type: String, required: true },
  description: { type: String },
  subject: { type: String, required: true },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute', required: false },
  facultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Faculty', required: false },
  department: { type: String },
  course: { type: String },
  academicYear: { type: String },
  semester: { type: String },
  durationMinutes: { type: Number, required: true, default: 60 },
  totalMarks: { type: Number, default: 100 },
  passingPercentage: { type: Number, default: 40 },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  visibilityDate: { type: Date },
  
  // Randomization & Question Selection
  questionSelectionType: { type: String, enum: ['RANDOM', 'FIXED'], default: 'RANDOM' },
  questionCount: { type: Number, default: 10 },
  shuffleQuestions: { type: Boolean, default: true },
  shuffleOptions: { type: Boolean, default: true },
  negativeMarking: { type: Boolean, default: true },
  negativeMarkValue: { type: Number, default: 0.5 },
  marksPerQuestion: { type: Number, default: 2 },
  accessCode: { type: String },
  code: { type: String },
  section: { type: String },
  batch: { type: String },
  year: { type: String },
  instructions: { type: String },

  // Embedded Questions (Option A support for inline created/imported questions)
  embeddedQuestions: [mongoose.Schema.Types.Mixed],
  questions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],

  // Security Configuration
  securityConfig: {
    cameraRequired: { type: Boolean, default: true },
    micRequired: { type: Boolean, default: true },
    fullScreenRequired: { type: Boolean, default: true },
    screenShareRequired: { type: Boolean, default: true },
    tabSwitchDetection: { type: Boolean, default: true },
    focusLossDetection: { type: Boolean, default: true },
    faceDetection: { type: Boolean, default: true },
    eyeTracking: { type: Boolean, default: true },
    headMovementDetection: { type: Boolean, default: true },
    copyPasteProtection: { type: Boolean, default: true },
    keyboardShortcutBlocking: { type: Boolean, default: true },
    autoSubmitOnTimeEnd: { type: Boolean, default: true },
    proctoringRequired: { type: Boolean, default: true },
    maxViolationsBeforeTermination: { type: Number, default: 3 }
  },

  // Certificate Configuration
  certificateConfig: {
    enabled: { type: Boolean, default: true },
    eligibilityMinPercentage: { type: Number, default: 50 },
    facultyApprovalRequired: { type: Boolean, default: true }
  },

  approvalStatus: { type: String, enum: ['Draft', 'Pending Approval', 'Approved', 'Rejected'], default: 'Approved' },
  rejectionReason: { type: String },
  status: { type: String, enum: ['Draft', 'Pending Approval', 'Scheduled', 'Upcoming', 'Live', 'Completed', 'Cancelled', 'Archived'], default: 'Scheduled' }
}, { timestamps: true });

module.exports = mongoose.model('Test', testSchema);
