const express = require('express');
const multer = require('multer');
const path = require('path');
const router = express.Router();
const {
  uploadRecording,
  getRecordings,
  getRecordingById,
  streamRecordingFile,
  submitReview,
  deleteRecording
} = require('../controllers/examRecordingController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

// Multer memory storage (ideal for Vercel serverless environment & MongoDB video storage)
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 } // 500 MB max
});

// Stream WebM Video with HTTP Range headers
router.get('/stream', streamRecordingFile);

// Student screen recording upload on exam completion / termination
router.post('/upload', protect, authorize('STUDENT'), upload.single('recording'), uploadRecording);

// Faculty & Admin recording management routes
router.get('/', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), getRecordings);
router.get('/:id', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), getRecordingById);
router.patch('/:id/review', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), submitReview);
router.delete('/:id', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), deleteRecording);

module.exports = router;
