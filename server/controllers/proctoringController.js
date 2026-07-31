const path = require('path');
const fs = require('fs');
const Violation = require('../models/Violation');
const TestAttempt = require('../models/TestAttempt');
const Test = require('../models/Test');
const User = require('../models/User');
const Student = require('../models/Student');
const AuditLog = require('../models/AuditLog');
const Warning = require('../models/Warning');
const ExamTermination = require('../models/ExamTermination');

// @desc    Log Proctoring Violation
// @route   POST /api/proctoring/violation
// @access  Private (STUDENT)
const reportViolation = async (req, res) => {
  try {
    const { attemptId, eventType, description } = req.body;
    const studentId = req.user._id;

    const attempt = await TestAttempt.findOne({ attemptId, studentId });
    if (!attempt || attempt.status !== 'IN_PROGRESS') {
      return res.status(400).json({ message: 'No active exam attempt found' });
    }

    const test = await Test.findById(attempt.testId);

    // ESC Key, Window Blur, Tab Switch, or Immediate Termination events
    const isImmediateTermination = [
      'ESCAPE_KEY_EXIT_FULLSCREEN',
      'FULLSCREEN_EXIT',
      'TAB_SWITCH',
      'WINDOW_BLUR',
      'SCREEN_SHARE_STOPPED',
      'SECURITY_TERMINATION'
    ].includes(eventType);

    const violation = await Violation.create({
      studentId,
      testId: attempt.testId,
      attemptId,
      instituteId: attempt.instituteId,
      eventType,
      severity: 'HIGH',
      description: description || `Violation event triggered: ${eventType}`,
      automaticAction: isImmediateTermination ? 'EXAM_TERMINATED' : 'WARNING_ISSUED'
    });

    attempt.violationCount = (attempt.violationCount || 0) + 1;
    const maxAllowed = (test && test.securityConfig && test.securityConfig.maxViolationsBeforeTermination) || 3;
    let terminated = false;

    if (isImmediateTermination || attempt.violationCount >= maxAllowed) {
      attempt.status = 'TERMINATED';
      attempt.terminationReason = isImmediateTermination
        ? 'IMMEDIATE TERMINATION: ESC Key pressed / Fullscreen Mode Exited.'
        : `Auto-terminated due to ${attempt.violationCount} security violations (Max allowed: ${maxAllowed}).`;
      attempt.terminatedBy = 'SYSTEM_SECURITY_ENGINE';
      terminated = true;

      violation.automaticAction = 'EXAM_TERMINATED';
      await violation.save();

      if (req.io) {
        req.io.emit('student-terminated', { attemptId, reason: attempt.terminationReason });
      }
    }

    await attempt.save();

    return res.json({
      violationCount: attempt.violationCount,
      maxAllowed,
      terminated,
      reason: attempt.terminationReason,
      message: terminated 
        ? 'Exam terminated due to ESC key / Fullscreen violation.' 
        : `Security warning logged. Current violations: ${attempt.violationCount}/${maxAllowed}`
    });

  } catch (error) {
    console.error('[Violation Log Error]', error);
    return res.status(500).json({ message: 'Failed to record proctoring violation' });
  }
};

// @desc    Get Live Proctoring Grid Feed — ACTIVE STUDENTS ONLY
// @route   GET /api/proctoring/live-feed
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const getLiveFeed = async (req, res) => {
  try {
    // Only show students who are ACTIVELY taking the exam right now
    let query = { status: { $in: ['IN_PROGRESS', 'TERMINATED'] } };
    let activeAttempts = await TestAttempt.find(query)
      .populate('testId', 'testName subject durationMinutes totalMarks')
      .sort({ startedAt: -1 });

    if (req.user.role !== 'ADMIN' && req.user.instituteId) {
      const filtered = activeAttempts.filter(att => 
        !att.instituteId || att.instituteId.toString() === req.user.instituteId.toString()
      );
      if (filtered.length > 0) {
        activeAttempts = filtered;
      }
    }

    const activeSessions = await Promise.all(activeAttempts.map(async (att) => {
      let userObj = await User.findById(att.studentId);
      let studentObj = await Student.findOne({ userId: att.studentId });
      if (!studentObj && userObj) {
        studentObj = await Student.findOne({ email: userObj.email });
      }

      const name = userObj?.name || studentObj?.name || 'Candidate';
      const studentIdCode = userObj?.studentIdStr || studentObj?.studentIdCode || '';
      const email = userObj?.email || studentObj?.email || '';
      const accountStatus = userObj?.status || studentObj?.status || 'Active';
      const department = studentObj?.department || '';
      const course = studentObj?.course || '';

      // Live progress: how many questions answered so far
      const questionsAnswered = (att.questions || []).filter(q =>
        q.selectedOptionId || (q.selectedOptionIds && q.selectedOptionIds.length > 0) || q.textAnswer
      ).length;
      const totalQuestions = (att.questions || []).length;
      const remainingSeconds = Math.max(0, Math.floor((new Date(att.expiresAt) - new Date()) / 1000));
      const elapsedSeconds = Math.floor((new Date() - new Date(att.startedAt)) / 1000);

      return {
        attemptId: att.attemptId,
        studentId: att.studentId,
        studentName: name,
        studentIdCode,
        email,
        accountStatus,
        department,
        course,
        testTitle: att.testId ? att.testId.testName : 'Proctored Examination',
        testSubject: att.testId ? att.testId.subject : '',
        totalMarks: att.testId ? att.testId.totalMarks : 100,
        startedAt: att.startedAt,
        expiresAt: att.expiresAt,
        elapsedSeconds,
        remainingSeconds,
        violationCount: att.violationCount || 0,
        questionsAnswered,
        totalQuestions,
        status: att.status,
        terminationReason: att.terminationReason || '',
        chatMessages: att.chatMessages || []
      };
    }));

    // De-duplicate: activeSessions is sorted newest first (startedAt: -1).
    // Keep ONLY the single latest attempt per student & test pair.
    const seen = new Set();
    const dedupedSessions = [];
    for (const s of activeSessions) {
      const key = `${s.studentId}_${s.testTitle}`;
      if (!seen.has(key)) {
        seen.add(key);
        dedupedSessions.push(s);
      }
    }

    return res.json({ activeSessions: dedupedSessions });
  } catch (error) {
    console.error('[Live Feed Error]', error);
    return res.status(500).json({ message: 'Failed to fetch live proctoring feed' });
  }
};

// @desc    Get live chat history for attempt
// @route   GET /api/proctoring/chat/:attemptId
// @access  Private (FACULTY, INSTITUTE, ADMIN, STUDENT)
const getChatHistory = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const attempt = await TestAttempt.findOne({ attemptId }).select('chatMessages');
    return res.json({ chatMessages: attempt?.chatMessages || [] });
  } catch (error) {
    console.error('[Get Chat History Error]', error);
    return res.status(500).json({ message: 'Failed to fetch chat history' });
  }
};

// @desc    Terminate Exam Manually
// @route   POST /api/proctoring/terminate
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const terminateExam = async (req, res) => {
  try {
    const { attemptId, reason } = req.body;

    const attempt = await TestAttempt.findOne({ attemptId });
    if (!attempt) {
      return res.status(404).json({ message: 'Attempt not found' });
    }

    attempt.status = 'TERMINATED';
    attempt.terminationReason = reason || 'Terminated manually by Proctoring Officer';
    attempt.terminatedBy = `${req.user.role}: ${req.user.name}`;
    await attempt.save();

    await AuditLog.create({
      userId: req.user._id,
      userName: req.user.name,
      role: req.user.role,
      action: 'MANUAL_EXAM_TERMINATION',
      entityType: 'TEST_ATTEMPT',
      entityId: attemptId,
      instituteId: attempt.instituteId,
      description: `Exam attempt ${attemptId} terminated by ${req.user.name}. Reason: ${reason}`
    });

    return res.json({ message: `Exam attempt ${attemptId} has been terminated.` });
  } catch (error) {
    console.error('[Terminate Exam Error]', error);
    return res.status(500).json({ message: 'Failed to terminate exam' });
  }
};

// @desc    Resume / Restart Exam for Student
// @route   POST /api/proctoring/resume
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const resumeExam = async (req, res) => {
  try {
    const { attemptId } = req.body;

    const attempt = await TestAttempt.findOne({ attemptId });
    if (!attempt) {
      return res.status(404).json({ message: 'Attempt not found' });
    }

    attempt.status = 'IN_PROGRESS';
    attempt.terminationReason = undefined;
    attempt.terminatedBy = undefined;
    await attempt.save();

    await AuditLog.create({
      userId: req.user._id,
      userName: req.user.name,
      role: req.user.role,
      action: 'FACULTY_EXAM_RESUME',
      entityType: 'TEST_ATTEMPT',
      entityId: attemptId,
      instituteId: attempt.instituteId,
      description: `Faculty ${req.user.name} resumed exam attempt ${attemptId} for student.`
    });

    if (req.io) {
      req.io.emit(`resume-exam-${attemptId}`, { attemptId, message: 'Faculty authorized exam resumption.' });
      req.io.emit('student-exam-resumed', { attemptId });
    }

    return res.json({ message: `Exam attempt ${attemptId} has been successfully resumed.` });
  } catch (error) {
    console.error('[Resume Exam Error]', error);
    return res.status(500).json({ message: 'Failed to resume exam' });
  }
};


// @desc    Save screen recording after exam submit (multipart upload)
// @route   POST /api/proctoring/save-recording
// @access  Private (STUDENT)
const saveRecording = async (req, res) => {
  try {
    const { attemptId, durationSeconds } = req.body;
    const file = req.file;

    if (!file) return res.status(400).json({ message: 'No recording file received' });

    const attempt = await TestAttempt.findOne({ attemptId });
    if (!attempt) return res.status(404).json({ message: 'Attempt not found' });

    // Store relative URL path so it can be served statically
    attempt.recordingUrl = `/recordings/${file.filename}`;
    attempt.recordingFilename = file.filename;
    attempt.recordingSize = file.size;
    attempt.recordingDurationSeconds = durationSeconds ? Number(durationSeconds) : null;
    await attempt.save();

    console.log(`[Recording Saved] Attempt ${attemptId} → ${file.filename} (${(file.size / 1024 / 1024).toFixed(2)} MB)`);
    return res.json({ message: 'Recording saved successfully', recordingUrl: attempt.recordingUrl });
  } catch (error) {
    console.error('[Save Recording Error]', error);
    return res.status(500).json({ message: 'Failed to save recording' });
  }
};

// @desc    Get all exam recordings for faculty (SUBMITTED / TERMINATED)
// @route   GET /api/proctoring/recordings
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const getRecordings = async (req, res) => {
  try {
    let query = { status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED', 'TERMINATED'] }, recordingUrl: { $exists: true, $ne: null } };
    if (req.user.role !== 'ADMIN') query.instituteId = req.user.instituteId;

    const attempts = await TestAttempt.find(query)
      .populate('testId', 'testName subject')
      .sort({ submittedAt: -1 });

    const recordings = await Promise.all(attempts.map(async (att) => {
      let userObj = await User.findById(att.studentId);
      let studentObj = await Student.findOne({ userId: att.studentId });
      const name = userObj?.name || studentObj?.name || 'Candidate';
      const email = userObj?.email || studentObj?.email || '';
      const studentIdCode = userObj?.studentIdStr || studentObj?.studentIdCode || 'STU-XXXX';

      return {
        attemptId: att.attemptId,
        studentName: name,
        studentIdCode,
        email,
        testTitle: att.testId?.testName || 'Proctored Examination',
        testSubject: att.testId?.subject || '',
        status: att.status,
        submittedAt: att.submittedAt,
        score: att.score,
        totalMarks: att.totalMarks,
        violationCount: att.violationCount,
        recordingUrl: att.recordingUrl,
        recordingSize: att.recordingSize,
        recordingDurationSeconds: att.recordingDurationSeconds
      };
    }));

    return res.json({ recordings });
  } catch (error) {
    console.error('[Get Recordings Error]', error);
    return res.status(500).json({ message: 'Failed to fetch recordings' });
  }
};

// @desc    Faculty issues warning to candidate
// @route   POST /api/proctoring/warn
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const warnCandidate = async (req, res) => {
  try {
    const { attemptId, reason, message } = req.body;
    const facultyId = req.user._id;

    const attempt = await TestAttempt.findOne({ attemptId });
    if (!attempt) return res.status(404).json({ message: 'Attempt not found' });

    const warning = await Warning.create({
      studentId: attempt.studentId,
      testId: attempt.testId,
      attemptId,
      facultyId,
      reason: reason || 'SECURITY_POLICY_WARNING',
      message: message || 'Please maintain exam integrity and keep your camera active.'
    });

    if (req.io) {
      req.io.emit(`warning-${attemptId}`, {
        warningMessage: warning.message,
        reason: warning.reason,
        facultyName: req.user.name
      });
      req.io.emit('student-warning-issued', { attemptId, reason: warning.reason });
    }

    return res.json({ message: 'Warning issued successfully', warning });
  } catch (error) {
    console.error('[Warn Candidate Error]', error);
    return res.status(500).json({ message: 'Failed to issue warning' });
  }
};

// @desc    Faculty allows candidate to continue / override lock
// @route   POST /api/proctoring/continue
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const allowContinueCandidate = async (req, res) => {
  try {
    const { attemptId, reason } = req.body;
    const attempt = await TestAttempt.findOne({ attemptId });
    if (!attempt) return res.status(404).json({ message: 'Attempt not found' });

    attempt.status = 'IN_PROGRESS';
    attempt.terminationReason = null;
    attempt.terminatedBy = null;
    await attempt.save();

    await AuditLog.create({
      userId: req.user._id,
      userName: req.user.name,
      role: req.user.role,
      action: 'FACULTY_EXAM_OVERRIDE_CONTINUE',
      entityType: 'TEST_ATTEMPT',
      entityId: attemptId,
      instituteId: attempt.instituteId,
      description: `Faculty ${req.user.name} unblocked student attempt ${attemptId}. Reason: ${reason || 'Issue resolved'}`
    });

    if (req.io) {
      req.io.emit(`resume-exam-${attemptId}`, { attemptId, message: 'Faculty authorized exam resumption.' });
      req.io.emit('student-exam-resumed', { attemptId });
    }

    return res.json({ message: 'Candidate authorized to continue examination', attempt });
  } catch (error) {
    console.error('[Allow Continue Error]', error);
    return res.status(500).json({ message: 'Failed to authorize candidate resumption' });
  }
};

// @desc    Faculty sends broadcast announcement to candidates
// @route   POST /api/proctoring/announcement
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const sendAnnouncement = async (req, res) => {
  try {
    const { testId, message } = req.body;

    if (req.io) {
      req.io.emit('exam-announcement', {
        testId,
        message,
        sender: req.user.name,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
    }

    return res.json({ message: 'Announcement broadcasted successfully' });
  } catch (error) {
    console.error('[Send Announcement Error]', error);
    return res.status(500).json({ message: 'Failed to send announcement' });
  }
};

// @desc    Get Post-Exam Comprehensive Analytics & Violations Timeline Report
// @route   GET /api/proctoring/report/:testId
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const getPostExamReport = async (req, res) => {
  try {
    const { testId } = req.params;

    const test = await Test.findById(testId);
    if (!test) return res.status(404).json({ message: 'Test not found' });

    const attempts = await TestAttempt.find({ testId })
      .sort({ startedAt: -1 });

    const violations = await Violation.find({ testId })
      .sort({ createdAt: -1 });

    const warnings = await Warning.find({ testId })
      .populate('facultyId', 'name')
      .sort({ createdAt: -1 });

    const totalStudents = attempts.length;
    const completedCount = attempts.filter(a => a.status === 'SUBMITTED' || a.status === 'AUTO_SUBMITTED').length;
    const terminatedCount = attempts.filter(a => a.status === 'TERMINATED').length;
    const activeCount = attempts.filter(a => a.status === 'IN_PROGRESS').length;
    const passedCount = attempts.filter(a => a.passed).length;
    const failedCount = Math.max(0, completedCount - passedCount);

    const violationTypeBreakdown = {};
    violations.forEach(v => {
      violationTypeBreakdown[v.eventType] = (violationTypeBreakdown[v.eventType] || 0) + 1;
    });

    const studentReports = await Promise.all(attempts.map(async (att) => {
      let userObj = await User.findById(att.studentId);
      let studentObj = await Student.findOne({ userId: att.studentId });
      const name = userObj?.name || studentObj?.name || 'Candidate';
      const studentIdCode = userObj?.studentIdStr || studentObj?.studentIdCode || 'STU-XXXX';
      const email = userObj?.email || studentObj?.email || '';

      const studentViolations = violations.filter(v => v.attemptId === att.attemptId);
      const studentWarnings = warnings.filter(w => w.attemptId === att.attemptId);

      // Build chronological activity timeline
      const timeline = [];
      timeline.push({ time: att.startedAt, type: 'EXAM_STARTED', title: 'Exam Started', desc: 'Session initiated and snapshot generated' });
      
      studentViolations.forEach(v => {
        timeline.push({ time: v.createdAt, type: 'VIOLATION', title: `Violation: ${v.eventType}`, desc: v.description, severity: v.severity });
      });

      studentWarnings.forEach(w => {
        timeline.push({ time: w.createdAt, type: 'WARNING', title: 'Faculty Warning', desc: w.message, by: w.facultyId?.name });
      });

      if (att.submittedAt) {
        timeline.push({ time: att.submittedAt, type: 'SUBMITTED', title: `Exam ${att.status}`, desc: `Score: ${att.score}/${att.totalMarks}` });
      }

      timeline.sort((a, b) => new Date(a.time) - new Date(b.time));

      return {
        attemptId: att.attemptId,
        studentName: name,
        studentIdCode,
        email,
        status: att.status,
        startedAt: att.startedAt,
        submittedAt: att.submittedAt,
        score: att.score,
        totalMarks: att.totalMarks,
        passed: att.passed,
        violationCount: att.violationCount || 0,
        warningCount: studentWarnings.length,
        chatMessages: att.chatMessages || [],
        timeline
      };
    }));

    return res.json({
      testSummary: {
        testName: test.testName,
        subject: test.subject,
        durationMinutes: test.durationMinutes,
        totalMarks: test.totalMarks,
        passingPercentage: test.passingPercentage,
        totalStudents,
        completedCount,
        terminatedCount,
        activeCount,
        passedCount,
        failedCount,
        passPercentage: completedCount > 0 ? Number(((passedCount / completedCount) * 100).toFixed(1)) : 0,
        violationTypeBreakdown
      },
      studentReports
    });
  } catch (error) {
    console.error('[Get Post Exam Report Error]', error);
    return res.status(500).json({ message: 'Failed to generate post-exam report' });
  }
};

// @desc    Send live chat message (HTTP & Socket relay)
// @route   POST /api/proctoring/chat
// @access  Private (FACULTY, INSTITUTE, ADMIN, STUDENT)
const sendChatMessage = async (req, res) => {
  try {
    const { attemptId, message, sender, senderRole } = req.body;
    if (!attemptId || !message) {
      return res.status(400).json({ message: 'AttemptId and message are required' });
    }

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const chatPayload = {
      attemptId,
      sender: sender || req.user.name || 'Proctor',
      senderRole: senderRole || req.user.role || 'FACULTY',
      message,
      timestamp
    };

    await TestAttempt.updateOne(
      { attemptId },
      { $push: { chatMessages: chatPayload } }
    );

    if (req.io) {
      req.io.emit(`chat-${attemptId}`, chatPayload);
      req.io.emit('global-chat-message', chatPayload);
    }

    return res.json({ message: 'Chat message sent', chatMessage: chatPayload });
  } catch (error) {
    console.error('[Send Chat Error]', error);
    return res.status(500).json({ message: 'Failed to send chat message' });
  }
};

module.exports = {
  reportViolation,
  getLiveFeed,
  getChatHistory,
  sendChatMessage,
  terminateExam,
  resumeExam,
  saveRecording,
  getRecordings,
  warnCandidate,
  allowContinueCandidate,
  sendAnnouncement,
  getPostExamReport
};
