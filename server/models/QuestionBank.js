const mongoose = require('mongoose');

const questionBankSchema = new mongoose.Schema({
  title: { type: String, required: true },
  subject: { type: String, required: true },
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute', required: true },
  facultyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Faculty' },
  description: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('QuestionBank', questionBankSchema);
