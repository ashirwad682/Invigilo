const Test = require('../models/Test');
const TestAttempt = require('../models/TestAttempt');
const Result = require('../models/Result');
const Student = require('../models/Student');

// Helper to compute exact effective end date of an examination
const getEffectiveEndDate = (test) => {
  const startDate = new Date(test.startDate);
  const durationMs = (Number(test.durationMinutes) || 60) * 60000;
  let endDate = test.endDate ? new Date(test.endDate) : new Date(startDate.getTime() + durationMs);
  if (isNaN(endDate.getTime())) {
    endDate = new Date(startDate.getTime() + durationMs);
  }
  return endDate;
};

// @desc    Get Student Dashboard Statistics & Overview
// @route   GET /api/student/dashboard
// @access  Private (STUDENT)
const getStudentDashboard = async (req, res) => {
  try {
    const studentDoc = await Student.findOne({ userId: req.user._id }).catch(() => null);
    const studentIds = [req.user._id];
    if (studentDoc) studentIds.push(studentDoc._id);
    const instituteId = req.user.instituteId;

    const testFilter = { status: { $nin: ['Draft', 'Cancelled', 'Archived'] } };
    if (instituteId) {
      testFilter.$or = [{ instituteId }, { instituteId: null }, { instituteId: { $exists: false } }];
    }

    let upcomingTests = await Test.find(testFilter).sort({ startDate: 1 });
    if (!upcomingTests || upcomingTests.length === 0) {
      upcomingTests = await Test.find({ status: { $nin: ['Draft', 'Cancelled', 'Archived'] } }).sort({ startDate: 1 });
    }

    const testsWithAttemptInfo = await Promise.all(upcomingTests.map(async (test) => {
      const allAttempts = await TestAttempt.find({ studentId: { $in: studentIds }, testId: test._id }).sort({ createdAt: -1 });
      const submittedAttempt = allAttempts.find(a => a.status === 'SUBMITTED' || a.status === 'AUTO_SUBMITTED');
      const terminatedAttempt = allAttempts.find(a => a.status === 'TERMINATED');
      const inProgressAttempt = allAttempts.find(a => a.status === 'IN_PROGRESS');

      if (submittedAttempt && inProgressAttempt) {
        inProgressAttempt.status = submittedAttempt.status;
        inProgressAttempt.submittedAt = submittedAttempt.submittedAt || new Date();
        await inProgressAttempt.save().catch(() => {});
      }

      let attempt = submittedAttempt || inProgressAttempt || terminatedAttempt || allAttempts[0];
      const now = new Date();
      const testStartDate = new Date(test.startDate);
      const testEndDate = getEffectiveEndDate(test);

      if (attempt && attempt.status === 'IN_PROGRESS' && attempt.expiresAt && now > new Date(attempt.expiresAt)) {
        attempt.status = 'AUTO_SUBMITTED';
        attempt.submittedAt = now;
        attempt.submissionReason = 'EXAM_TIME_EXPIRED';
        await attempt.save().catch(err => console.error('[Auto-Expire Save Error]', err.message));
      }

      let userStatus = 'READY_TO_LAUNCH';
      let statusReason = `Active Window Open: Scheduled from ${testStartDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })} to ${testEndDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })}.`;
      let attemptId = attempt ? attempt.attemptId : null;
      let terminationReason = attempt ? attempt.terminationReason : '';

      if (attempt) {
        if (attempt.status === 'SUBMITTED' || attempt.status === 'AUTO_SUBMITTED') {
          userStatus = 'SUBMITTED';
          statusReason = attempt.status === 'AUTO_SUBMITTED' 
            ? 'Auto-Submitted: Examination duration ended.' 
            : 'Successfully completed and submitted by candidate.';
        } else if (attempt.status === 'TERMINATED') {
          userStatus = 'TERMINATED';
          statusReason = attempt.terminationReason || 'Exam terminated due to security policy violations (ESC key / Fullscreen exit).';
        } else if (attempt.status === 'IN_PROGRESS') {
          userStatus = 'IN_PROGRESS';
          statusReason = 'Exam session currently active in progress.';
        } else {
          userStatus = (now < testStartDate) ? 'NOT_STARTED_YET' : (now > testEndDate) ? 'MISSED' : 'READY_TO_LAUNCH';
        }
      } else {
        if (now < testStartDate) {
          userStatus = 'NOT_STARTED_YET';
          statusReason = `Scheduled Exam: Window opens at ${testStartDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Launch button will unlock automatically at start time.`;
        } else if (now > testEndDate) {
          userStatus = 'MISSED';
          statusReason = `Missed Deadline: Examination window closed at ${testEndDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. You did not attempt this test during the scheduled period.`;
        }
      }

      return {
        ...test.toObject(),
        formattedStartDate: testStartDate.toLocaleString([], { dateStyle: 'medium', timeStyle: 'medium' }),
        formattedEndDate: testEndDate.toLocaleString([], { dateStyle: 'medium', timeStyle: 'medium' }),
        userStatus,
        statusReason,
        attemptId,
        terminationReason
      };
    }));

    const pastAttempts = await TestAttempt.find({ studentId: { $in: studentIds } })
      .populate('testId', 'testName subject')
      .sort({ createdAt: -1 });

    const results = await Result.find({ studentId: { $in: studentIds } });
    const passedCount = results.filter(r => r.passed).length;
    const failedCount = results.filter(r => !r.passed).length;

    let avgPercentage = 0;
    if (results.length > 0) {
      const sum = results.reduce((acc, r) => acc + (r.percentage || 0), 0);
      avgPercentage = Number((sum / results.length).toFixed(2));
    }

    return res.json({
      stats: {
        upcomingCount: testsWithAttemptInfo.filter(t => t.userStatus === 'READY_TO_LAUNCH' || t.userStatus === 'IN_PROGRESS' || t.userStatus === 'NOT_STARTED_YET').length,
        completedCount: pastAttempts.length,
        passedCount,
        failedCount,
        avgPercentage
      },
      studentProfile: studentDoc ? {
        collegeName: studentDoc.collegeName || 'Global Institute of Technology',
        instituteName: studentDoc.collegeName || 'Global Institute of Technology',
        department: studentDoc.department || 'Computer Science & Engineering',
        course: studentDoc.course || 'B.Tech - Computer Science & Engineering',
        academicYear: studentDoc.academicYear || '2026-2027',
        semester: studentDoc.semester || '1',
        section: studentDoc.section || 'A'
      } : {
        collegeName: 'Global Institute of Technology',
        instituteName: 'Global Institute of Technology',
        department: 'Computer Science & Engineering',
        course: 'B.Tech - Computer Science & Engineering'
      },
      upcomingTests: testsWithAttemptInfo,
      recentAttempts: pastAttempts.slice(0, 5)
    });
  } catch (error) {
    console.error('[Student Dashboard Error]', error);
    return res.status(500).json({ message: 'Failed to fetch student dashboard stats' });
  }
};

// @desc    Get Upcoming Eligible Examinations
// @route   GET /api/student/tests/upcoming
// @access  Private (STUDENT)
const getUpcomingTests = async (req, res) => {
  try {
    const studentId = req.user._id;
    const testFilter = { status: { $nin: ['Draft', 'Cancelled', 'Archived'] } };
    if (req.user.instituteId) {
      testFilter.$or = [{ instituteId: req.user.instituteId }, { instituteId: null }, { instituteId: { $exists: false } }];
    }

    let tests = await Test.find(testFilter).sort({ startDate: 1 });
    if (!tests || tests.length === 0) {
      tests = await Test.find({ status: { $nin: ['Draft', 'Cancelled', 'Archived'] } }).sort({ startDate: 1 });
    }

    const testsWithAttemptInfo = await Promise.all(tests.map(async (test) => {
      const allAttempts = await TestAttempt.find({ studentId, testId: test._id }).sort({ createdAt: -1 });
      const submittedAttempt = allAttempts.find(a => a.status === 'SUBMITTED' || a.status === 'AUTO_SUBMITTED');
      const terminatedAttempt = allAttempts.find(a => a.status === 'TERMINATED');
      const inProgressAttempt = allAttempts.find(a => a.status === 'IN_PROGRESS');

      let attempt = submittedAttempt || terminatedAttempt || inProgressAttempt || allAttempts[0];
      const now = new Date();
      const testStartDate = new Date(test.startDate);
      const testEndDate = getEffectiveEndDate(test);

      if (attempt && attempt.status === 'IN_PROGRESS' && (now > new Date(attempt.expiresAt) || now > testEndDate)) {
        attempt.status = 'AUTO_SUBMITTED';
        attempt.submittedAt = now;
        attempt.submissionReason = 'EXAM_TIME_EXPIRED';
        await attempt.save().catch(err => console.error('[Auto-Expire Save Error]', err.message));
      }

      let userStatus = 'READY_TO_LAUNCH';
      let statusReason = `Active Window Open: Scheduled from ${testStartDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })} to ${testEndDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })}.`;
      let attemptId = attempt ? attempt.attemptId : null;
      let terminationReason = attempt ? attempt.terminationReason : '';

      if (attempt) {
        if (attempt.status === 'SUBMITTED' || attempt.status === 'AUTO_SUBMITTED') {
          userStatus = 'SUBMITTED';
          statusReason = attempt.status === 'AUTO_SUBMITTED' 
            ? 'Auto-Submitted: Examination duration ended.' 
            : 'Successfully completed and submitted by candidate.';
        } else if (attempt.status === 'TERMINATED') {
          userStatus = 'TERMINATED';
          statusReason = attempt.terminationReason || 'Exam terminated due to security policy violations (ESC key / Fullscreen exit).';
        } else if (attempt.status === 'IN_PROGRESS') {
          userStatus = 'IN_PROGRESS';
          statusReason = 'Exam session currently active in progress.';
        }
      } else {
        if (now < testStartDate) {
          userStatus = 'NOT_STARTED_YET';
          statusReason = `Scheduled Exam: Window opens at ${testStartDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Launch button will unlock automatically at start time.`;
        } else if (now > testEndDate) {
          userStatus = 'MISSED';
          statusReason = `Missed Deadline: Examination window closed at ${testEndDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. You did not attempt this test during the scheduled period.`;
        }
      }

      return {
        ...test.toObject(),
        formattedStartDate: testStartDate.toLocaleString([], { dateStyle: 'medium', timeStyle: 'medium' }),
        formattedEndDate: testEndDate.toLocaleString([], { dateStyle: 'medium', timeStyle: 'medium' }),
        userStatus,
        statusReason,
        attemptId,
        terminationReason
      };
    }));

    return res.json({ tests: testsWithAttemptInfo });
  } catch (error) {
    console.error('[Get Upcoming Tests Error]', error);
    return res.status(500).json({ message: 'Failed to fetch upcoming examinations' });
  }
};

module.exports = {
  getStudentDashboard,
  getUpcomingTests
};
