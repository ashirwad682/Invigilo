const express = require('express');
const router = express.Router();
const { verifyCertificate } = require('../controllers/certificateController');

// Public Verification Endpoint
router.get('/certificate/:verificationId', verifyCertificate);

module.exports = router;
