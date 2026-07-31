const express = require('express');
const router = express.Router();
const {
  getInstituteDashboard,
  registerFaculty,
  getInstituteFaculties,
  getInstituteStudents,
  createDepartment,
  getDepartments,
  createCourse,
  getCourses
} = require('../controllers/instituteController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

router.use(protect);
router.use(authorize('INSTITUTE'));

router.get('/dashboard', getInstituteDashboard);
router.get('/faculties', getInstituteFaculties);
router.post('/faculties', registerFaculty);
router.get('/students', getInstituteStudents);
router.get('/departments', getDepartments);
router.post('/departments', createDepartment);
router.get('/courses', getCourses);
router.post('/courses', createCourse);

module.exports = router;
