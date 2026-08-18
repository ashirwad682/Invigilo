const express = require('express');
const router = express.Router();
const {
  getFacultyDashboard,
  createQuestion,
  createBatchQuestions,
  updateQuestion,
  deleteQuestion,
  getQuestions,
  createTest,
  createExam,
  getMyTests,
  updateTest,
  deleteTest,
  getStudentAttemptsList,
  getAttemptDetails,
  evaluateSubjectiveAnswers,
  exportResultsReport,
  blockStudent,
  unblockStudent,
  getStudentProfile,
  getAllStudentsList
} = require('../controllers/facultyController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);
router.use(authorize('FACULTY', 'INSTITUTE', 'ADMIN'));

router.get('/dashboard', getFacultyDashboard);
router.get('/questions', getQuestions);
router.post('/questions', createQuestion);
router.post('/questions/batch', createBatchQuestions);
router.put('/questions/:questionId', updateQuestion);
router.delete('/questions/:questionId', deleteQuestion);
router.get('/tests', getMyTests);
router.post('/tests', createTest);
router.post('/exams/create', createExam);
router.put('/tests/:testId', updateTest);
router.delete('/tests/:testId', deleteTest);

router.get('/attempts', getStudentAttemptsList);
router.get('/attempts/:attemptId', getAttemptDetails);
router.patch('/attempts/:attemptId/evaluate', evaluateSubjectiveAnswers);
router.get('/results/export', exportResultsReport);

// Student Account Management & Profile Controls
router.get('/students', getAllStudentsList);
router.get('/students/:studentId/profile', getStudentProfile);
router.post('/students/block', blockStudent);
router.post('/students/unblock', unblockStudent);

module.exports = router;
