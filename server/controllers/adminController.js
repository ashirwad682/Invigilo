const bcrypt = require('bcryptjs');
const Institute = require('../models/Institute');
const User = require('../models/User');
const Faculty = require('../models/Faculty');
const Student = require('../models/Student');
const Test = require('../models/Test');
const TestAttempt = require('../models/TestAttempt');
const Violation = require('../models/Violation');
const Certificate = require('../models/Certificate');
const AuditLog = require('../models/AuditLog');

// @desc    Get Admin Dashboard Stats
// @route   GET /api/admin/dashboard
// @access  Private (ADMIN)
const getAdminDashboard = async (req, res) => {
  try {
    const totalInstitutes = await Institute.countDocuments();
    const totalFaculties = await Faculty.countDocuments();
    const totalStudents = await Student.countDocuments();
    const totalTests = await Test.countDocuments();
    const liveTests = await Test.countDocuments({ status: 'Live' });
    const scheduledTests = await Test.countDocuments({ status: 'Scheduled' });
    const completedTests = await Test.countDocuments({ status: 'Completed' });
    const totalAttempts = await TestAttempt.countDocuments();
    const totalViolations = await Violation.countDocuments();
    const certificatesIssued = await Certificate.countDocuments({ status: 'Issued' });
    const suspendedAccounts = await User.countDocuments({ status: { $in: ['Suspended', 'Blocked'] } });

    return res.json({
      stats: {
        totalInstitutes,
        totalFaculties,
        totalStudents,
        totalTests,
        liveTests,
        scheduledTests,
        completedTests,
        totalAttempts,
        totalViolations,
        certificatesIssued,
        suspendedAccounts
      }
    });
  } catch (error) {
    console.error('[Admin Dashboard Error]', error);
    return res.status(500).json({ message: 'Error retrieving admin stats' });
  }
};

// @desc    Create New Institute (Admin Only)
// @route   POST /api/admin/institutes
// @access  Private (ADMIN)
const createInstitute = async (req, res) => {
  try {
    const {
      instituteName,
      registrationNumber,
      email,
      password,
      phone,
      address,
      city,
      state,
      pinCode,
      website,
      contactPerson,
      authorizedPerson
    } = req.body;

    if (!instituteName || !email || !password || !registrationNumber) {
      return res.status(400).json({ message: 'Please provide all required institute parameters' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    const count = await Institute.countDocuments();
    const instituteCode = `INS-2026-${String(count + 1).padStart(4, '0')}`;

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const instituteUser = await User.create({
      name: instituteName,
      email: email.toLowerCase(),
      passwordHash,
      role: 'INSTITUTE',
      status: 'Active',
      instituteIdStr: instituteCode
    });

    const institute = await Institute.create({
      instituteCode,
      instituteName,
      registrationNumber,
      email: email.toLowerCase(),
      phone: phone || '9999999999',
      address,
      city,
      state,
      pinCode,
      website,
      contactPerson,
      authorizedPerson,
      status: 'Active',
      userId: instituteUser._id
    });

    instituteUser.instituteId = institute._id;
    await instituteUser.save();

    await AuditLog.create({
      userName: req.user.name,
      role: 'ADMIN',
      action: 'CREATE_INSTITUTE',
      entityType: 'INSTITUTE',
      entityId: institute._id.toString(),
      description: `Admin created Institute ${instituteName} (${instituteCode})`
    });

    return res.status(201).json({
      message: 'Institute created successfully',
      institute
    });
  } catch (error) {
    console.error('[Create Institute Error]', error);
    return res.status(500).json({ message: 'Failed to create institute' });
  }
};

// @desc    Get All Institutes
// @route   GET /api/admin/institutes
// @access  Private (ADMIN)
const getInstitutes = async (req, res) => {
  try {
    const { search, status } = req.query;
    let query = {};
    if (status) query.status = status;
    if (search) {
      query.$or = [
        { instituteName: { $regex: search, $options: 'i' } },
        { instituteCode: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const institutes = await Institute.find(query).sort({ createdAt: -1 });
    return res.json({ institutes });
  } catch (error) {
    console.error('[Get Institutes Error]', error);
    return res.status(500).json({ message: 'Failed to fetch institutes' });
  }
};

// @desc    Update Institute Status (Approve, Suspend, Block, Reactivate)
// @route   PATCH /api/admin/institutes/:id/status
// @access  Private (ADMIN)
const updateInstituteStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const institute = await Institute.findById(req.params.id);
    if (!institute) {
      return res.status(404).json({ message: 'Institute not found' });
    }

    institute.status = status;
    await institute.save();

    // Update associated User account status
    if (institute.userId) {
      await User.findByIdAndUpdate(institute.userId, { status });
    }

    await AuditLog.create({
      userName: req.user.name,
      role: 'ADMIN',
      action: 'UPDATE_INSTITUTE_STATUS',
      entityType: 'INSTITUTE',
      entityId: institute._id.toString(),
      description: `Institute ${institute.instituteName} status updated to ${status}`
    });

    return res.json({ message: `Institute status updated to ${status}`, institute });
  } catch (error) {
    console.error('[Update Institute Status Error]', error);
    return res.status(500).json({ message: 'Failed to update institute status' });
  }
};

// @desc    Get All Audit Logs
// @route   GET /api/admin/audit-logs
// @access  Private (ADMIN)
const getAuditLogs = async (req, res) => {
  try {
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100);
    return res.json({ logs });
  } catch (error) {
    console.error('[Get Audit Logs Error]', error);
    return res.status(500).json({ message: 'Failed to fetch audit logs' });
  }
};

module.exports = {
  getAdminDashboard,
  createInstitute,
  getInstitutes,
  updateInstituteStatus,
  getAuditLogs
};
