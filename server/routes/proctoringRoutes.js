const express = require('express');
const multer = require('multer');
const path = require('path');
const router = express.Router();
const {
  reportViolation,
  getLiveFeed,
  getChatHistory,
  sendChatMessage,
  terminateExam,
  resumeExam,
  saveRecording,
  getRecordings,
  warnCandidate,
  allowContinueCandidate,
  sendAnnouncement,
  getPostExamReport,
  updateLiveFrame,
  forceSubmitExam
} = require('../controllers/proctoringController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

// ── Multer: save WebM recordings to /server/recordings/ ──────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', 'recordings'));
  },
  filename: (req, file, cb) => {
    const attemptId = req.body?.attemptId || 'unknown';
    const timestamp = Date.now();
    cb(null, `rec_${attemptId}_${timestamp}.webm`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500 MB max
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('video/') || file.mimetype === 'application/octet-stream') {
      cb(null, true);
    } else {
      cb(new Error('Only video files allowed'));
    }
  }
});

// ── Live Proctoring Routes ────────────────────────────────────────────────
router.post('/violation', protect, authorize('STUDENT'), reportViolation);
router.post('/live-frame', protect, authorize('STUDENT'), updateLiveFrame);
router.get('/live-feed', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), getLiveFeed);
router.get('/chat/:attemptId', protect, getChatHistory);
router.post('/chat', protect, sendChatMessage);
router.post('/warn', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), warnCandidate);
router.post('/continue', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), allowContinueCandidate);
router.post('/terminate', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), terminateExam);
router.post('/resume', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), resumeExam);
router.post('/force-submit', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), forceSubmitExam);
router.post('/announcement', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), sendAnnouncement);
router.get('/report/:testId', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), getPostExamReport);

// ── Recording Routes ───────────────────────────────────────────────────────
// Student uploads recording on exam submit
router.post('/save-recording', protect, authorize('STUDENT'), upload.single('recording'), saveRecording);
// Faculty fetches list of saved recordings
router.get('/recordings', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), getRecordings);

module.exports = router;
