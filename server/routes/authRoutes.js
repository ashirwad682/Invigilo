const express = require('express');
const router = express.Router();
const { login, adminLogin, registerStudent, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/login', login);
router.post('/admin-login', adminLogin);
router.post('/student-register', registerStudent);
router.get('/me', protect, getMe);

module.exports = router;
