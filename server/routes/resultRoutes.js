const express = require('express');
const router = express.Router();
const {
  getStudentResults,
  getAllResults,
  getResultDetails,
  publishResult
} = require('../controllers/resultController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.get('/student', protect, authorize('STUDENT'), getStudentResults);
router.get('/all', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), getAllResults);
router.get('/:resultId', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), getResultDetails);
router.post('/:resultId/publish', protect, authorize('FACULTY', 'INSTITUTE', 'ADMIN'), publishResult);

module.exports = router;
