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

// Multer temporary storage location
const tempStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const tempDir = path.join(__dirname, '..', 'recordings', 'temp');
    const fs = require('fs');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    cb(null, tempDir);
  },
  filename: (req, file, cb) => {
    cb(null, `temp_${Date.now()}_${Math.random().toString(36).substr(2, 6)}.webm`);
  }
});

const upload = multer({
  storage: tempStorage,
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
