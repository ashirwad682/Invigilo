const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const Institute = require('../models/Institute');
const AuditLog = require('../models/AuditLog');

const generateToken = (id, role, instituteId = null) => {
  return jwt.sign(
    { id, role, instituteId },
    process.env.JWT_SECRET || 'examshield_super_secret_jwt_key_2026_proctor_platform',
    { expiresIn: '1d' }
  );
};

// @desc    Common Login for Student, Faculty, Institute
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    let { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email/Username and password are required' });
    }

    const cleanInput = String(email).trim();
    const cleanEmail = cleanInput.toLowerCase();

    const user = await User.findOne({
      $or: [
        { email: cleanEmail },
        { email: cleanInput },
        { studentIdStr: cleanInput },
        { facultyIdStr: cleanInput },
        { instituteIdStr: cleanInput },
        { email: cleanEmail.includes('@') ? cleanEmail : `${cleanEmail}@git.edu` }
      ]
    });

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials. User account not found.' });
    }

    const cleanPassword = String(password).trim();
    let isMatch = await bcrypt.compare(cleanPassword, user.passwordHash);
    if (!isMatch) {
      // Direct comparison fallback for plain seed passwords if bcrypt differs
      isMatch = (user.passwordHash === cleanPassword);
    }

    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials. Incorrect password.' });
    }

    if (user.status === 'Suspended' || user.status === 'Blocked' || user.status === 'Deactivated') {
      return res.status(403).json({ message: `Your account status is '${user.status}'. Access denied.` });
    }

    const token = generateToken(user._id, user.role, user.instituteId);

    // Audit log
    await AuditLog.create({
      userId: user._id,
      userName: user.name,
      role: user.role,
      action: 'LOGIN_SUCCESS',
      instituteId: user.instituteId,
      description: `User ${user.email} logged in successfully as ${user.role}`
    });

    const enrichedUser = await enrichUserProfile(user);

    return res.json({
      token,
      user: enrichedUser
    });
  } catch (error) {
    console.error('[Login Controller Error]', error);
    return res.status(500).json({ message: 'Server error during authentication' });
  }
};

// @desc    Admin 12-Digit Key Login
// @route   POST /api/auth/admin-login
// @access  Public
const adminLogin = async (req, res) => {
  try {
    const { adminKey } = req.body;

    if (!adminKey) {
      return res.status(400).json({ message: 'Admin login key is required' });
    }

    const masterAdminKey = process.env.ADMIN_SECRET_KEY || '123456789012';

    if (adminKey.toString().trim() !== masterAdminKey.toString().trim()) {
      return res.status(401).json({ message: 'Invalid 12-digit Admin Key' });
    }

    const token = jwt.sign(
      { id: 'SUPER_ADMIN_ID', role: 'ADMIN', name: 'Platform Administrator' },
      process.env.JWT_SECRET || 'examshield_super_secret_jwt_key_2026_proctor_platform',
      { expiresIn: '1d' }
    );

    // Audit log
    await AuditLog.create({
      userName: 'Platform Administrator',
      role: 'ADMIN',
      action: 'ADMIN_LOGIN_SUCCESS',
      description: 'Super Admin logged in using 12-digit key'
    });

    return res.json({
      token,
      user: {
        _id: 'SUPER_ADMIN_ID',
        name: 'Platform Administrator',
        email: 'admin@examshield.com',
        role: 'ADMIN'
      }
    });
  } catch (error) {
    console.error('[Admin Login Error]', error);
    return res.status(500).json({ message: 'Server error during admin authentication' });
  }
};

// @desc    Student Self Registration
// @route   POST /api/auth/student-register
// @access  Public
const registerStudent = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      enrollmentNumber,
      instituteId,
      department,
      course,
      academicYear,
      semester,
      section
    } = req.body;

    if (!name || !email || !password || !instituteId || !department || !course) {
      return res.status(400).json({ message: 'Please fill all required student fields' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ message: 'Account with this email already exists' });
    }

    const institute = await Institute.findById(instituteId);
    if (!institute) {
      return res.status(400).json({ message: 'Selected institute does not exist' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const count = await Student.countDocuments({ instituteId });
    const studentIdCode = `STU-2026-${String(count + 1).padStart(4, '0')}`;

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'STUDENT',
      status: 'Active',
      instituteId: institute._id,
      departmentId: null,
      academicYear: academicYear || '2026-2027',
      semester: semester || '1',
      section: section || 'A',
      phone,
      studentIdStr: studentIdCode
    });

    const student = await Student.create({
      studentIdCode,
      enrollmentNumber: enrollmentNumber || studentIdCode,
      name,
      email: email.toLowerCase(),
      phone,
      instituteId: institute._id,
      department,
      course,
      academicYear: academicYear || '2026-2027',
      semester: semester || '1',
      section: section || 'A',
      userId: user._id
    });

    const token = generateToken(user._id, user.role, user.instituteId);

    return res.status(201).json({
      message: 'Student registered successfully',
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        studentIdStr: studentIdCode,
        instituteId: user.instituteId
      }
    });
  } catch (error) {
    console.error('[Student Registration Error]', error);
    return res.status(500).json({ message: 'Failed to register student' });
  }
};

// Helper to enrich user object with Institute, Department, Course metadata
const enrichUserProfile = async (userDoc) => {
  if (!userDoc) return null;
  const userObj = userDoc.toObject ? userDoc.toObject() : { ...userDoc };

  let instDoc = null;
  if (userObj.instituteId) {
    instDoc = await Institute.findById(userObj.instituteId).catch(() => null);
    if (instDoc) {
      userObj.collegeName = instDoc.instituteName;
      userObj.instituteName = instDoc.instituteName;
    }
  }

  if (userObj.role === 'STUDENT') {
    const studentDoc = (await Student.findOne({ userId: userObj._id })) || (await Student.findOne({ email: userObj.email }));
    if (studentDoc) {
      userObj.studentIdStr = studentDoc.studentIdCode || userObj.studentIdStr || 'STU-2026-0001';
      userObj.studentIdCode = studentDoc.studentIdCode || userObj.studentIdStr || 'STU-2026-0001';
      userObj.enrollmentNumber = studentDoc.enrollmentNumber || userObj.enrollmentNumber || '';
      userObj.collegeName = studentDoc.collegeName || userObj.collegeName || instDoc?.instituteName || 'Global Institute of Technology';
      userObj.instituteName = userObj.collegeName;
      userObj.course = studentDoc.course || userObj.course || 'B.Tech CSE';
      userObj.department = studentDoc.department || userObj.department || 'Computer Science';
      userObj.academicYear = studentDoc.academicYear || userObj.academicYear || '2026-2027';
      userObj.semester = studentDoc.semester || userObj.semester || '6';
      userObj.section = studentDoc.section || userObj.section || 'A';
      userObj.cgpa = studentDoc.cgpa !== undefined ? studentDoc.cgpa : 8.8;
    } else {
      userObj.collegeName = userObj.collegeName || instDoc?.instituteName || 'Global Institute of Technology';
      userObj.instituteName = userObj.collegeName;
      userObj.department = userObj.department || 'Computer Science';
      userObj.course = userObj.course || 'B.Tech CSE';
      userObj.studentIdStr = userObj.studentIdStr || 'STU-2026-0001';
    }
  } else if (userObj.role === 'FACULTY') {
    const facultyDoc = (await Faculty.findOne({ userId: userObj._id })) || (await Faculty.findOne({ email: userObj.email }));
    if (facultyDoc) {
      userObj.facultyIdStr = facultyDoc.facultyIdCode || userObj.facultyIdStr || 'FAC-2026-0001';
      userObj.employeeId = facultyDoc.employeeId || userObj.employeeId || '';
      userObj.department = facultyDoc.department || userObj.department || 'Computer Science';
      userObj.designation = facultyDoc.designation || userObj.designation || 'Assistant Professor';
      userObj.instituteName = instDoc?.instituteName || 'Global Institute of Technology';
    }
  } else if (userObj.role === 'INSTITUTE') {
    const ownInst = (await Institute.findOne({ userId: userObj._id })) || (await Institute.findOne({ email: userObj.email })) || instDoc;
    if (ownInst) {
      userObj.instituteIdStr = ownInst.instituteCode || userObj.instituteIdStr || '';
      userObj.instituteName = ownInst.instituteName || userObj.instituteName || userObj.name || 'Global Institute of Technology';
      userObj.registrationCode = ownInst.registrationCode || ownInst.registrationNumber || userObj.registrationCode || '';
    }
  }

  delete userObj.passwordHash;
  return userObj;
};

// @desc    Get Current User Profile
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Not authorized' });
    }

    const enrichedUser = await enrichUserProfile(req.user);
    return res.json({ user: enrichedUser });
  } catch (error) {
    console.error('[getMe Error]', error);
    return res.json({ user: req.user });
  }
};

module.exports = {
  login,
  adminLogin,
  registerStudent,
  getMe
};
