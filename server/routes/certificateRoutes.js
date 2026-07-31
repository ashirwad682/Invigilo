const express = require('express');
const router = express.Router();
const {
  getStudentCertificates,
  getPendingCertificates,
  updateCertificateDetails,
  approveCertificate,
  rejectCertificate
} = require('../controllers/certificateController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);

router.get('/student', authorize('STUDENT'), getStudentCertificates);
router.get('/pending', authorize('FACULTY', 'INSTITUTE', 'ADMIN'), getPendingCertificates);
router.put('/:certId', authorize('FACULTY', 'INSTITUTE', 'ADMIN'), updateCertificateDetails);
router.post('/:certId/approve', authorize('FACULTY', 'INSTITUTE', 'ADMIN'), approveCertificate);
router.patch('/:certId/status', authorize('FACULTY', 'INSTITUTE', 'ADMIN'), approveCertificate);
router.post('/:certId/reject', authorize('FACULTY', 'INSTITUTE', 'ADMIN'), rejectCertificate);

module.exports = router;
