const express = require('express');
const router = express.Router();
const { getStudentDashboard, getUpcomingTests } = require('../controllers/studentController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);
router.use(authorize('STUDENT'));

const { saveAnswer, submitExam, handleHeartbeat, reportSecurityEvent } = require('../controllers/examController');

router.get('/dashboard', getStudentDashboard);
router.get('/tests/upcoming', getUpcomingTests);

// Attempt Endpoints Aliases
router.post('/attempts/:attemptId/answer', saveAnswer);
router.post('/attempts/:attemptId/submit', submitExam);
router.post('/attempts/:attemptId/heartbeat', handleHeartbeat);
router.post('/attempts/:attemptId/security-event', reportSecurityEvent);

module.exports = router;
