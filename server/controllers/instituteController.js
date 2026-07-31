const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Faculty = require('../models/Faculty');
const Student = require('../models/Student');
const Department = require('../models/Department');
const Course = require('../models/Course');
const Test = require('../models/Test');
const Result = require('../models/Result');
const AuditLog = require('../models/AuditLog');

// @desc    Get Institute Dashboard Statistics
// @route   GET /api/institute/dashboard
// @access  Private (INSTITUTE)
const getInstituteDashboard = async (req, res) => {
  try {
    const instituteId = req.user.instituteId;

    const totalStudents = await Student.countDocuments({ instituteId });
    const totalFaculty = await Faculty.countDocuments({ instituteId });
    const totalTests = await Test.countDocuments({ instituteId });
    const liveTests = await Test.countDocuments({ instituteId, status: 'Live' });
    const scheduledTests = await Test.countDocuments({ instituteId, status: 'Scheduled' });
    const completedTests = await Test.countDocuments({ instituteId, status: 'Completed' });
    const totalPassed = await Result.countDocuments({ instituteId, passed: true });
    const totalFailed = await Result.countDocuments({ instituteId, passed: false });

    return res.json({
      stats: {
        totalStudents,
        totalFaculty,
        totalTests,
        liveTests,
        scheduledTests,
        completedTests,
        totalPassed,
        totalFailed
      }
    });
  } catch (error) {
    console.error('[Institute Dashboard Error]', error);
    return res.status(500).json({ message: 'Failed to fetch institute dashboard statistics' });
  }
};

// @desc    Register Faculty Member (Institute Only)
// @route   POST /api/institute/faculties
// @access  Private (INSTITUTE)
const registerFaculty = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      employeeId,
      department,
      designation,
      phone,
      subject,
      course
    } = req.body;

    const instituteId = req.user.instituteId;

    if (!name || !email || !password || !employeeId || !department) {
      return res.status(400).json({ message: 'Please provide all required faculty details' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    const count = await Faculty.countDocuments({ instituteId });
    const facultyIdCode = `FAC-2026-${String(count + 1).padStart(4, '0')}`;

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const facultyUser = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'FACULTY',
      status: 'Active',
      instituteId,
      phone,
      facultyIdStr: facultyIdCode
    });

    const faculty = await Faculty.create({
      facultyIdCode,
      employeeId,
      name,
      email: email.toLowerCase(),
      phone,
      instituteId,
      department,
      designation: designation || 'Assistant Professor',
      subject,
      course,
      status: 'Active',
      userId: facultyUser._id
    });

    await AuditLog.create({
      userId: req.user._id,
      userName: req.user.name,
      role: 'INSTITUTE',
      action: 'REGISTER_FACULTY',
      entityType: 'FACULTY',
      entityId: faculty._id.toString(),
      instituteId,
      description: `Institute registered Faculty ${name} (${facultyIdCode})`
    });

    return res.status(201).json({
      message: 'Faculty registered successfully',
      faculty
    });
  } catch (error) {
    console.error('[Register Faculty Error]', error);
    return res.status(500).json({ message: 'Failed to register faculty' });
  }
};

// @desc    Get Institute Faculty Members
// @route   GET /api/institute/faculties
// @access  Private (INSTITUTE)
const getInstituteFaculties = async (req, res) => {
  try {
    const faculties = await Faculty.find({ instituteId: req.user.instituteId }).sort({ createdAt: -1 });
    return res.json({ faculties });
  } catch (error) {
    console.error('[Get Faculty Error]', error);
    return res.status(500).json({ message: 'Failed to fetch faculties' });
  }
};

// @desc    Get Institute Students
// @route   GET /api/institute/students
// @access  Private (INSTITUTE)
const getInstituteStudents = async (req, res) => {
  try {
    const students = await Student.find({ instituteId: req.user.instituteId }).sort({ createdAt: -1 });
    return res.json({ students });
  } catch (error) {
    console.error('[Get Students Error]', error);
    return res.status(500).json({ message: 'Failed to fetch students' });
  }
};

// @desc    Create Department
// @route   POST /api/institute/departments
// @access  Private (INSTITUTE)
const createDepartment = async (req, res) => {
  try {
    const { name, code, description } = req.body;
    const department = await Department.create({
      name,
      code,
      description,
      instituteId: req.user.instituteId
    });
    return res.status(201).json({ department });
  } catch (error) {
    console.error('[Create Department Error]', error);
    return res.status(500).json({ message: 'Failed to create department' });
  }
};

// @desc    Get Departments
// @route   GET /api/institute/departments
// @access  Private (INSTITUTE)
const getDepartments = async (req, res) => {
  try {
    const departments = await Department.find({ instituteId: req.user.instituteId });
    return res.json({ departments });
  } catch (error) {
    console.error('[Get Departments Error]', error);
    return res.status(500).json({ message: 'Failed to fetch departments' });
  }
};

// @desc    Create Course
// @route   POST /api/institute/courses
// @access  Private (INSTITUTE)
const createCourse = async (req, res) => {
  try {
    const { courseName, courseCode, durationYears, semestersCount } = req.body;
    const course = await Course.create({
      courseName,
      courseCode,
      durationYears: durationYears || 4,
      semestersCount: semestersCount || 8,
      instituteId: req.user.instituteId
    });
    return res.status(201).json({ course });
  } catch (error) {
    console.error('[Create Course Error]', error);
    return res.status(500).json({ message: 'Failed to create course' });
  }
};

// @desc    Get Courses
// @route   GET /api/institute/courses
// @access  Private (INSTITUTE)
const getCourses = async (req, res) => {
  try {
    const courses = await Course.find({ instituteId: req.user.instituteId });
    return res.json({ courses });
  } catch (error) {
    console.error('[Get Courses Error]', error);
    return res.status(500).json({ message: 'Failed to fetch courses' });
  }
};

module.exports = {
  getInstituteDashboard,
  registerFaculty,
  getInstituteFaculties,
  getInstituteStudents,
  createDepartment,
  getDepartments,
  createCourse,
  getCourses
};
