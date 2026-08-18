const mongoose = require('mongoose');

const attemptOptionSchema = new mongoose.Schema({
  optionId: { type: String, required: true },
  text: { type: String, required: true }
});

const attemptQuestionSchema = new mongoose.Schema({
  questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
  attemptQuestionId: { type: String, required: true },
  questionText: { type: String, required: true },
  questionType: { type: String, required: true },
  options: [attemptOptionSchema],
  marks: { type: Number, default: 2 },
  negativeMarks: { type: Number, default: 0.5 },
  
  // Student MongoDB Answer State
  selectedOptionId: { type: String, default: null },
  selectedOptionIds: [{ type: String }],
  selectedAnswer: { type: String, default: null },
  textAnswer: { type: String, default: '' },
  answerStatus: { 
    type: String, 
    enum: ['ANSWERED', 'UNANSWERED'], 
    default: 'UNANSWERED' 
  },
  isMarkedForReview: { type: Boolean, default: false },
  markedForReview: { type: Boolean, default: false },
  selectedAt: { type: Date },
  lastUpdatedAt: { type: Date, default: Date.now },
  answeredAt: { type: Date }
});

const chatMessageSchema = new mongoose.Schema({
  sender: { type: String, required: true },
  senderRole: { type: String, required: true },
  message: { type: String, required: true },
  image: { type: String },
  timestamp: { type: String }
}, { timestamps: true });

const testAttemptSchema = new mongoose.Schema({
  attemptId: { type: String, required: true, unique: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  testId: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute', required: true },
  startedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  submittedAt: { type: Date },
  submissionReason: {
    type: String,
    enum: ['MANUAL_SUBMISSION', 'EXAM_TIME_EXPIRED', 'FACULTY_TERMINATED', 'POLICY_TERMINATED', 'SECURITY_TERMINATION'],
    default: 'MANUAL_SUBMISSION'
  },
  status: {
    type: String,
    enum: ['IN_PROGRESS', 'SUBMITTED', 'AUTO_SUBMITTED', 'TERMINATED'],
    default: 'IN_PROGRESS'
  },
  questions: [attemptQuestionSchema],
  score: { type: Number, default: 0 },
  totalMarks: { type: Number, default: 0 },
  passed: { type: Boolean, default: false },
  violationCount: { type: Number, default: 0 },
  terminationReason: { type: String },
  terminatedBy: { type: String },
  // Live Chat History
  chatMessages: [chatMessageSchema],
  // Screen Recording — saved when student submits the exam
  recordingUrl: { type: String },
  recordingFilename: { type: String },
  recordingSize: { type: Number },
  recordingDurationSeconds: { type: Number },
  // Real-time canvas live preview thumbnail
  liveFrame: { type: String },
  // Faculty Force Submit & Explanation
  facultyExplanation: { type: String },
  submittedByFaculty: { type: Boolean, default: false },
  submittedByFacultyName: { type: String }
}, { timestamps: true });

testAttemptSchema.index({ studentId: 1, testId: 1 }, { unique: true });
testAttemptSchema.index({ status: 1 });

module.exports = mongoose.model('TestAttempt', testAttemptSchema);
