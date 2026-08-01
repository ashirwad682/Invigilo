const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const path = require('path');
dotenv.config({ path: path.join(__dirname, '../.env') });

const connectDB = require('../config/db');
const User = require('../models/User');
const Admin = require('../models/Admin');
const Institute = require('../models/Institute');
const Faculty = require('../models/Faculty');
const Student = require('../models/Student');
const Department = require('../models/Department');
const Course = require('../models/Course');
const Question = require('../models/Question');
const Test = require('../models/Test');

const seedData = async () => {
  try {
    await connectDB();
    console.log('[Seed] Clearing existing demo collections...');

    await User.deleteMany({});
    await Admin.deleteMany({});
    await Institute.deleteMany({});
    await Faculty.deleteMany({});
    await Student.deleteMany({});
    await Department.deleteMany({});
    await Course.deleteMany({});
    await Question.deleteMany({});
    await Test.deleteMany({});

    console.log('[Seed] Seeding Admin Configuration...');
    const adminKey = process.env.ADMIN_SECRET_KEY || '123456789012';
    const keyHash = await bcrypt.hash(adminKey, 10);
    await Admin.create({ keyHash, name: 'System Super Admin' });

    console.log('[Seed] Seeding Demo Institute...');
    const instituteSalt = await bcrypt.genSalt(10);
    const instPassHash = await bcrypt.hash('institute123', instituteSalt);

    const instituteUser = await User.create({
      name: 'Global Institute of Technology',
      email: 'institute@git.edu',
      passwordHash: instPassHash,
      role: 'INSTITUTE',
      status: 'Active',
      instituteIdStr: 'INS-2026-0001'
    });

    const institute = await Institute.create({
      instituteCode: 'INS-2026-0001',
      instituteName: 'Global Institute of Technology',
      registrationNumber: 'GIT-REG-998822',
      email: 'institute@git.edu',
      phone: '+1 800 555 0199',
      address: '742 Innovation Way, Tech Park',
      city: 'San Francisco',
      state: 'California',
      pinCode: '94105',
      website: 'https://git.edu',
      contactPerson: 'Dean Robert Vance',
      status: 'Active',
      userId: instituteUser._id
    });

    instituteUser.instituteId = institute._id;
    await instituteUser.save();

    console.log('[Seed] Seeding Departments & Courses...');
    const department = await Department.create({
      name: 'Computer Science & Engineering',
      code: 'CSE',
      instituteId: institute._id,
      description: 'Department of Computer Science and Software Engineering'
    });

    const course = await Course.create({
      courseName: 'B.Tech CSE',
      courseCode: 'CS-BT',
      instituteId: institute._id,
      departmentId: department._id,
      durationYears: 4,
      semestersCount: 8
    });

    console.log('[Seed] Seeding Faculty Member...');
    const facPassHash = await bcrypt.hash('faculty123', instituteSalt);
    const facultyUser = await User.create({
      name: 'Dr. Sarah Jenkins',
      email: 'faculty@git.edu',
      passwordHash: facPassHash,
      role: 'FACULTY',
      status: 'Active',
      instituteId: institute._id,
      facultyIdStr: 'FAC-2026-0001'
    });

    const faculty = await Faculty.create({
      facultyIdCode: 'FAC-2026-0001',
      employeeId: 'EMP-7711',
      name: 'Dr. Sarah Jenkins',
      email: 'faculty@git.edu',
      phone: '+1 415 555 0122',
      instituteId: institute._id,
      department: 'Computer Science',
      designation: 'Associate Professor',
      subject: 'Full Stack Web Development & System Security',
      course: 'B.Tech CSE',
      academicYear: '2026-2027',
      semester: '6',
      status: 'Active',
      userId: facultyUser._id
    });

    console.log('[Seed] Seeding Demo Student...');
    const studPassHash = await bcrypt.hash('student123', instituteSalt);
    const studentUser = await User.create({
      name: 'Ashirwad Kumar',
      email: 'student@git.edu',
      passwordHash: studPassHash,
      role: 'STUDENT',
      status: 'Active',
      instituteId: institute._id,
      academicYear: '2026-2027',
      semester: '6',
      section: 'A',
      studentIdStr: 'STU-2026-0001'
    });

    const student = await Student.create({
      studentIdCode: 'STU-2026-0001',
      enrollmentNumber: 'ENROLL-2026-9081',
      name: 'Ashirwad Kumar',
      email: 'student@git.edu',
      phone: '+1 415 555 0988',
      instituteId: institute._id,
      department: 'Computer Science',
      course: 'B.Tech CSE',
      academicYear: '2026-2027',
      semester: '6',
      section: 'A',
      status: 'Active',
      userId: studentUser._id
    });

    console.log('[Seed] Seeding Question Bank...');
    const q1 = await Question.create({
      questionText: 'In React, what hook is used to perform side effects after rendering?',
      questionType: 'MCQ_SINGLE',
      options: [
        { optionId: 'opt_1', text: 'useState', isCorrect: false },
        { optionId: 'opt_2', text: 'useEffect', isCorrect: true },
        { optionId: 'opt_3', text: 'useContext', isCorrect: false },
        { optionId: 'opt_4', text: 'useReducer', isCorrect: false }
      ],
      explanation: 'useEffect is designed for data fetching, subscriptions, or DOM mutations after render.',
      difficulty: 'Easy',
      marks: 2,
      negativeMarks: 0.5,
      instituteId: institute._id,
      facultyId: faculty._id
    });

    const q2 = await Question.create({
      questionText: 'True or False: MongoDB is a relational SQL database.',
      questionType: 'TRUE_FALSE',
      options: [
        { optionId: 'opt_tf_1', text: 'True', isCorrect: false },
        { optionId: 'opt_tf_2', text: 'False', isCorrect: true }
      ],
      correctAnswer: 'False',
      explanation: 'MongoDB is a document-oriented NoSQL database.',
      difficulty: 'Easy',
      marks: 2,
      negativeMarks: 0.5,
      instituteId: institute._id,
      facultyId: faculty._id
    });

    const q3 = await Question.create({
      questionText: 'What is the default HTTP port for Express web applications if not customized?',
      questionType: 'FILL_BLANK',
      correctAnswer: '3000',
      explanation: 'Port 3000 is conventionally used as default in Express boilerplate applications.',
      difficulty: 'Medium',
      marks: 2,
      negativeMarks: 0.5,
      instituteId: institute._id,
      facultyId: faculty._id
    });

    const q4 = await Question.create({
      questionText: 'Write a JavaScript snippet to return the square of a number `n`.',
      questionType: 'CODING',
      correctAnswer: 'return n * n;',
      codeTemplate: 'function square(n) {\n  // Write code here\n}',
      explanation: 'Multiplying n by n computes the square.',
      difficulty: 'Medium',
      marks: 4,
      negativeMarks: 1.0,
      instituteId: institute._id,
      facultyId: faculty._id
    });

    console.log('[Seed] Seeding Sample Active Examination...');
    const now = new Date();
    const activeEndDate = new Date(now.getTime() + 3 * 60 * 60 * 1000); // 3 hours from now

    const test = await Test.create({
      testName: 'Full-Stack React & Node.js Security Certification Exam',
      description: 'Official proctored examination testing React, Express, MongoDB, and web security protocols.',
      subject: 'Full Stack Web Development',
      instituteId: institute._id,
      facultyId: faculty._id,
      department: 'Computer Science',
      course: 'B.Tech CSE',
      academicYear: '2026-2027',
      semester: '6',
      durationMinutes: 45,
      totalMarks: 10,
      passingPercentage: 40,
      startDate: new Date(now.getTime() - 30 * 60 * 1000), // opened 30 mins ago
      endDate: activeEndDate,
      questionSelectionType: 'RANDOM',
      questionCount: 4,
      shuffleQuestions: true,
      shuffleOptions: true,
      negativeMarking: true,
      negativeMarkValue: 0.5,
      marksPerQuestion: 2,
      questions: [q1._id, q2._id, q3._id, q4._id],
      securityConfig: {
        cameraRequired: true,
        micRequired: true,
        fullScreenRequired: true,
        screenShareRequired: true,
        tabSwitchDetection: true,
        focusLossDetection: true,
        proctoringRequired: true,
        maxViolationsBeforeTermination: 3
      },
      certificateConfig: {
        enabled: true,
        eligibilityMinPercentage: 40,
        facultyApprovalRequired: false
      },
      approvalStatus: 'Approved',
      status: 'Live'
    });

    console.log('\n======================================================');
    console.log('  EXAMSHIELD DEMO SEED DATA CREATED SUCCESSFULLY!');
    console.log('======================================================');
    console.log('Admin 12-Digit Login Key : 123456789012');
    console.log('Institute Login          : institute@git.edu  |  institute123');
    console.log('Faculty Login            : faculty@git.edu    |  faculty123');
    console.log('Student Login            : student@git.edu    |  student123');
    console.log('Live Demo Exam           : ' + test.testName);
    console.log('======================================================\n');

    process.exit(0);
  } catch (error) {
    console.error('[Seed Error]', error);
    process.exit(1);
  }
};

seedData();
