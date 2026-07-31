const express = require('express');
const router = express.Router();
const {
  getAdminDashboard,
  createInstitute,
  getInstitutes,
  updateInstituteStatus,
  getAuditLogs
} = require('../controllers/adminController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);
router.use(authorize('ADMIN'));

router.get('/dashboard', getAdminDashboard);
router.get('/institutes', getInstitutes);
router.post('/institutes', createInstitute);
router.patch('/institutes/:id/status', updateInstituteStatus);
router.get('/audit-logs', getAuditLogs);

module.exports = router;
