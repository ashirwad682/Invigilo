const express = require('express');
const router = express.Router();
const { login, adminLogin, registerStudent, getMe, getPublicInstitutes, sendWhatsAppOTP, verifyWhatsAppOTP } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/login', login);
router.post('/admin-login', adminLogin);
router.post('/student-register', registerStudent);
router.get('/institutes', getPublicInstitutes);
router.post('/send-whatsapp-otp', sendWhatsAppOTP);
router.post('/verify-whatsapp-otp', verifyWhatsAppOTP);
router.get('/me', protect, getMe);

module.exports = router;

