const express = require('express');
const router = express.Router();
const {
  getPreCheckDetails,
  getActiveAttempt,
  startExam,
  handleHeartbeat,
  saveAnswer,
  submitExam
} = require('../controllers/examController');
const { createExam } = require('../controllers/facultyController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);

// Creation endpoint (Faculty / Admin / Institute)
router.post('/create', authorize('FACULTY', 'INSTITUTE', 'ADMIN'), createExam);

// Student Examination endpoints
router.get('/active', authorize('STUDENT'), getActiveAttempt);
router.get('/:testId/precheck', authorize('STUDENT'), getPreCheckDetails);
router.post('/:testId/start', authorize('STUDENT'), startExam);
router.post('/attempts/:attemptId/heartbeat', authorize('STUDENT'), handleHeartbeat);
router.post('/attempts/:attemptId/answer', authorize('STUDENT'), saveAnswer);
router.post('/attempts/:attemptId/submit', authorize('STUDENT'), submitExam);

module.exports = router;
