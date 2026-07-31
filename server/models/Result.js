const mongoose = require('mongoose');

const answerDetailSchema = new mongoose.Schema({
  questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question' },
  questionText: { type: String, required: true },
  questionType: { type: String },
  studentAnswer: { type: String, default: '(Not Answered)' }, // Student's selected option or text answer
  correctAnswer: { type: String, required: true }, // Correct option text or answer key
  questionMarks: { type: Number, default: 0 }, // Max marks for question
  marksObtained: { type: Number, default: 0 }, // Awarded marks
  answerStatus: { 
    type: String, 
    enum: ['CORRECT', 'INCORRECT', 'UNANSWERED', 'PENDING_MANUAL'],
    default: 'UNANSWERED' 
  },
  submittedAt: { type: Date, default: Date.now }
});

const resultSchema = new mongoose.Schema({
  attemptId: { type: String, required: true, unique: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  studentName: { type: String },
  studentEmail: { type: String },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute', required: true },
  facultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  testId: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true },
  testName: { type: String },
  
  // Question & Evaluation Counters
  totalQuestions: { type: Number, default: 0 },
  attemptedQuestions: { type: Number, default: 0 },
  correctAnswers: { type: Number, default: 0 },
  incorrectAnswers: { type: Number, default: 0 },
  unansweredQuestions: { type: Number, default: 0 },
  
  // Scoring
  totalMarks: { type: Number, required: true },
  marksObtained: { type: Number, required: true }, // Actual score
  score: { type: Number, required: true }, // Maintained for backward compatibility
  percentage: { type: Number, required: true },
  grade: { type: String, default: 'N/A' },
  passed: { type: Boolean, required: true },
  negativeMarksApplied: { type: Number, default: 0 },

  // Status & Publishing
  status: {
    type: String,
    enum: ['RESULT_PENDING_REVIEW', 'RESULT_PUBLISHED'],
    default: 'RESULT_PENDING_REVIEW'
  },
  published: { type: Boolean, default: false }, // Synced with status === 'RESULT_PUBLISHED'
  publishedBy: { type: String },
  publishedById: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  publishedAt: { type: Date },
  publishedTime: { type: String },
  facultyReviewNote: { type: String },

  // Individual Question Evaluation Array
  answerDetails: [answerDetailSchema],

  // Proctoring Audit Summary
  violationCount: { type: Number, default: 0 },
  violations: { type: Array, default: [] },
  terminationReason: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('Result', resultSchema);
