const mongoose = require('mongoose');

const optionSchema = new mongoose.Schema({
  optionId: { type: String, required: true },
  text: { type: String, required: true },
  isCorrect: { type: Boolean, default: false }
});

const questionSchema = new mongoose.Schema({
  questionBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'QuestionBank' },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute', required: true },
  facultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Faculty' },
  questionType: { 
    type: String, 
    enum: ['MCQ_SINGLE', 'MCQ_MULTI', 'TRUE_FALSE', 'FILL_BLANK', 'CODING', 'MATCHING', 'DESCRIPTIVE', 'SUBJECTIVE', 'COMPREHENSION'], 
    default: 'MCQ_SINGLE' 
  },
  questionText: { type: String, required: true },
  section: { type: String, default: 'Section A' },
  options: [optionSchema],
  correctAnswer: { type: String }, // For fill in blank, true/false, coding expected output, etc.
  explanation: { type: String },
  difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
  marks: { type: Number, default: 2 },
  negativeMarks: { type: Number, default: 0.5 },
  codeLanguage: { type: String, default: 'python' },
  codeTemplate: { type: String }, // For coding questions
  subQuestions: [mongoose.Schema.Types.Mixed] // For comprehension/passage questions
}, { timestamps: true });

module.exports = mongoose.model('Question', questionSchema);
