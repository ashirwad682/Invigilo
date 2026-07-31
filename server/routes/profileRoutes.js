const express = require('express');
const multer = require('multer');
const path = require('path');
const router = express.Router();
const { getMyProfile, updateMyProfile, uploadProfilePhoto } = require('../controllers/profileController');
const { protect } = require('../middleware/authMiddleware');

// Multer storage configuration for profile photos
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', 'public', 'uploads'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `profile_${req.user._id}_${Date.now()}${ext}`);
  }
});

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
