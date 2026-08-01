const express = require('express');
const multer = require('multer');
const path = require('path');
const router = express.Router();
const { getMyProfile, updateMyProfile, uploadProfilePhoto } = require('../controllers/profileController');
const { protect } = require('../middleware/authMiddleware');

// Multer memory storage configuration for storing photos as Base64 directly in MongoDB
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed for profile photo'));
    }
  }
});

router.use(protect);

router.get('/me', getMyProfile);
router.put('/me', updateMyProfile);
router.post('/upload-photo', upload.single('photo'), uploadProfilePhoto);

module.exports = router;
