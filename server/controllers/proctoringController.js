const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const Violation = require('../models/Violation');
const TestAttempt = require('../models/TestAttempt');
const Test = require('../models/Test');
const User = require('../models/User');
const Student = require('../models/Student');
const Question = require('../models/Question');
const Result = require('../models/Result');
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

    const isObjectId = mongoose.Types.ObjectId.isValid(attemptId);
    const attempt = await TestAttempt.findOne({
      studentId: { $in: [studentId, ...(req.user ? [req.user._id] : [])] },
      $or: [
        { attemptId },
        ...(isObjectId ? [{ _id: attemptId }] : [])
      ]
    }) || await TestAttempt.findOne({
      $or: [
        { attemptId },
        ...(isObjectId ? [{ _id: attemptId }] : [])
      ]
    });

    if (!attempt || attempt.status === 'SUBMITTED' || attempt.status === 'AUTO_SUBMITTED') {
      return res.status(400).json({ message: 'No active exam attempt found to record violation' });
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
      attemptId: attempt.attemptId,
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
      attempt.terminationReason = description || (isImmediateTermination
        ? 'IMMEDIATE TERMINATION: ESC Key pressed / Fullscreen Mode Exited.'
        : `Auto-terminated due to ${attempt.violationCount} security violations (Max allowed: ${maxAllowed}).`);
      attempt.terminatedBy = 'SYSTEM_SECURITY_ENGINE';
      terminated = true;

      violation.automaticAction = 'EXAM_TERMINATED';
      await violation.save();

      if (req.io) {
        req.io.emit('student-terminated', {
          attemptId: attempt.attemptId,
          _id: attempt._id.toString(),
          reason: attempt.terminationReason,
          studentName: req.user?.name || 'Candidate'
        });
        req.io.emit('proctor-violation', {
          roomId: attempt._id.toString(),
          attemptId: attempt.attemptId,
          studentName: req.user?.name || 'Candidate',
          eventType: eventType || 'SECURITY_VIOLATION',
          reason: attempt.terminationReason,
          automaticAction: 'EXAM_TERMINATED'
        });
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

// @desc    Get Live Active Proctoring Candidate Feed
// @route   GET /api/proctoring/live-feed
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const getLiveFeed = async (req, res) => {
  try {
    // Only show students who are ACTIVELY taking the exam right now
    let query = { status: { $in: ['IN_PROGRESS', 'TERMINATED'] } };
    let activeAttempts = await TestAttempt.find(query)
      .populate('testId', 'testName subject durationMinutes totalMarks testCode code')
      .sort({ startedAt: -1 });

    const userInstId = req.user?.instituteId ? String(req.user.instituteId._id || req.user.instituteId) : null;

    if (req.user?.role !== 'ADMIN' && userInstId) {
      const filtered = activeAttempts.filter(att => {
        if (!att.instituteId) return true;
        const attInstId = String(att.instituteId._id || att.instituteId);
        return attInstId === userInstId;
      });
      if (filtered.length > 0) {
        activeAttempts = filtered;
      }
    }

    const activeSessions = await Promise.all(activeAttempts.map(async (att) => {
      let userObj = null;
      let studentObj = null;

      if (att.studentId) {
        try {
          const isObjId = mongoose.Types.ObjectId.isValid(att.studentId);
          userObj = await User.findById(att.studentId).catch(() => null);
          if (!userObj && isObjId) {
            studentObj = await Student.findById(att.studentId).catch(() => null);
          }
          if (!studentObj && userObj) {
            studentObj = await Student.findOne({ userId: userObj._id }).catch(() => null) ||
                         await Student.findOne({ email: userObj.email }).catch(() => null);
          }
        } catch (_) {}
      }

      const name = userObj?.name || studentObj?.name || att.studentName || 'Candidate';
      const studentIdCode = userObj?.studentIdStr || studentObj?.studentIdCode || '';
      const email = userObj?.email || studentObj?.email || '';
      const accountStatus = userObj?.status || studentObj?.status || 'Active';
      const department = studentObj?.department || userObj?.department || '';
      const course = studentObj?.course || userObj?.course || '';

      const questionsAnswered = (att.questions || []).filter(q =>
        q && (q.selectedOptionId || (q.selectedOptionIds && q.selectedOptionIds.length > 0) || (q.textAnswer && q.textAnswer.trim().length > 0))
      ).length;
      const totalQuestions = (att.questions || []).length;

      const startedAtDate = att.startedAt ? new Date(att.startedAt) : new Date();
      const expiresAtDate = att.expiresAt ? new Date(att.expiresAt) : new Date(startedAtDate.getTime() + 3600000);

      const remainingSeconds = Math.max(0, Math.floor((expiresAtDate.getTime() - Date.now()) / 1000));
      const elapsedSeconds = Math.max(0, Math.floor((Date.now() - startedAtDate.getTime()) / 1000));

      const testObj = att.testId;
      const testCode = testObj ? (testObj.testCode || testObj.code || String(testObj._id || testObj).slice(-6).toUpperCase()) : 'EXAM_SYS';
      const testTitle = testObj ? (testObj.testName || 'Proctored Examination') : 'Proctored Examination';
      const testSubject = testObj ? (testObj.subject || 'General') : 'General';
      const totalMarks = testObj ? (testObj.totalMarks || 100) : 100;

      return {
        attemptId: att.attemptId || String(att._id),
        studentId: att.studentId,
        studentName: name,
        studentIdCode,
        email,
        accountStatus,
        department,
        course,
        testId: testObj ? (testObj._id || testObj) : '',
        testCode,
        testTitle,
        testSubject,
        totalMarks,
        startedAt: startedAtDate,
        expiresAt: expiresAtDate,
        elapsedSeconds,
        remainingSeconds,
        violationCount: att.violationCount || 0,
        questionsAnswered,
        totalQuestions,
        status: att.status || 'IN_PROGRESS',
        terminationReason: att.terminationReason || '',
        recordingUrl: att.recordingUrl || '',
        chatMessages: att.chatMessages || [],
        liveFrame: att.liveFrame || ''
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
    return res.status(500).json({ message: 'Failed to fetch live proctoring feed: ' + error.message });
  }
};

// @desc    Get live chat history for attempt
// @route   GET /api/proctoring/chat/:attemptId
// @access  Private (FACULTY, INSTITUTE, ADMIN, STUDENT)
const getChatHistory = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const isObjectId = mongoose.Types.ObjectId.isValid(attemptId);
    
    let targetAttempt = await TestAttempt.findOne({
      $or: [
        { attemptId },
        ...(isObjectId ? [{ _id: attemptId }, { testId: attemptId }] : [])
      ]
    });

    let queryOr = [
      { attemptId },
      ...(isObjectId ? [{ _id: attemptId }, { testId: attemptId }] : [])
    ];

    if (targetAttempt) {
      queryOr.push({ studentId: targetAttempt.studentId, testId: targetAttempt.testId });
    }

    const attempts = await TestAttempt.find({ $or: queryOr }).select('chatMessages');

    const seenMsgs = new Set();
    const allChatMessages = [];

    attempts.forEach(att => {
      if (att.chatMessages && att.chatMessages.length > 0) {
        att.chatMessages.forEach(m => {
          const imgKey = m.image ? (m.image.length + '_' + String(m.image).slice(-30)) : 'noimg';
          const key = m._id ? String(m._id) : `${m.sender}_${m.senderRole}_${m.message?.trim() || ''}_${m.timestamp || ''}_${imgKey}`;
          if (!seenMsgs.has(key)) {
            seenMsgs.add(key);
            allChatMessages.push(m);
          }
        });
      }
    });

    allChatMessages.sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeA - timeB;
    });

    return res.json({ chatMessages: allChatMessages });
  } catch (error) {
    console.error('[Get Chat History Error]', error);
    return res.status(500).json({ message: 'Failed to fetch chat history: ' + error.message });
  }
};



// @desc    Send Chat Message
// @route   POST /api/proctoring/chat
// @access  Private (FACULTY, INSTITUTE, ADMIN, STUDENT)
const sendChatMessage = async (req, res) => {
  try {
    const { attemptId, message, sender, senderRole, image } = req.body;
    if (!attemptId || !message) {
      return res.status(400).json({ message: 'AttemptId and message are required' });
    }

    const isObjectId = mongoose.Types.ObjectId.isValid(attemptId);
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const chatPayload = {
      attemptId,
      sender: sender || req.user.name || 'Proctor',
      senderRole: senderRole || req.user.role || 'FACULTY',
      message,
      image: image || null,
      timestamp
    };

    let attemptDoc = await TestAttempt.findOne({
      $or: [
        { attemptId },
        ...(isObjectId ? [{ _id: attemptId }] : [])
      ]
    });

    if (attemptDoc) {
      await TestAttempt.updateOne(
        { _id: attemptDoc._id },
        { $push: { chatMessages: chatPayload } }
      );
    } else {
      await TestAttempt.updateMany(
        { attemptId },
        { $push: { chatMessages: chatPayload } }
      );
    }

    if (req.io) {
      req.io.emit(`chat-${attemptId}`, chatPayload);
      if (attemptDoc && attemptDoc._id.toString() !== attemptId) {
        req.io.emit(`chat-${attemptDoc._id.toString()}`, chatPayload);
      }
      if (attemptDoc && attemptDoc.attemptId && attemptDoc.attemptId !== attemptId) {
        req.io.emit(`chat-${attemptDoc.attemptId}`, chatPayload);
      }
      req.io.emit('global-chat-message', chatPayload);
    }

    return res.json({ message: 'Chat message sent', chatMessage: chatPayload });
  } catch (error) {
    console.error('[Send Chat Error]', error);
    return res.status(500).json({ message: 'Failed to send chat message' });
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
    let { attemptId, reason, studentId, testId } = req.body;

    if (attemptId && typeof attemptId === 'object') {
      attemptId = attemptId.attemptId || attemptId._id || String(attemptId);
    }
    if (studentId && typeof studentId === 'object') {
      studentId = studentId._id || studentId.id || String(studentId);
    }
    if (testId && typeof testId === 'object') {
      testId = testId._id || testId.id || String(testId);
    }

    const isAttemptObjectId = attemptId ? mongoose.Types.ObjectId.isValid(attemptId) : false;
    const isStudentObjectId = studentId ? mongoose.Types.ObjectId.isValid(studentId) : false;
    const isTestObjectId = testId ? mongoose.Types.ObjectId.isValid(testId) : false;

    const queryOr = [];
    if (attemptId) {
      queryOr.push({ attemptId });
      if (isAttemptObjectId) queryOr.push({ _id: attemptId });
    }
    if (isStudentObjectId && isTestObjectId) {
      queryOr.push({ studentId, testId });
    }

    if (queryOr.length === 0) {
      return res.status(400).json({ message: 'No valid attempt, student, or test identifier provided.' });
    }

    let attempt = await TestAttempt.findOne({ $or: queryOr }).sort({ createdAt: -1 });

    if (!attempt && isStudentObjectId && isTestObjectId) {
      attempt = await TestAttempt.findOne({ studentId, testId }).sort({ createdAt: -1 });
    }

    if (!attempt) {
      return res.status(404).json({ message: 'Attempt not found' });
    }

    const effectiveStudentId = attempt.studentId;
    const effectiveTestId = attempt.testId;

    // 1. Update ALL attempt records in MongoDB for this student and test to IN_PROGRESS
    await TestAttempt.updateMany(
      { studentId: effectiveStudentId, testId: effectiveTestId },
      {
        $set: {
          status: 'IN_PROGRESS',
          terminationReason: undefined,
          terminatedBy: undefined,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000)
        }
      }
    );

    // 2. Also log a chat message in the attempt document confirming faculty reactivated session
    const resumeNote = `✅ SESSION UNLOCKED & REACTIVATED by ${req.user.name || 'Faculty Proctor'}.\nReason: ${reason || 'Technical issue resolved. You may resume your exam.'}`;
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    await TestAttempt.updateOne(
      { _id: attempt._id },
      {
        $push: {
          chatMessages: {
            sender: req.user.name || 'Faculty Proctor',
            senderRole: 'FACULTY',
            message: resumeNote,
            timestamp
          }
        }
      }
    ).catch(err => console.error('[Chat Note Push Warning]', err.message));

    // 3. Log Audit Trail in DB
    await AuditLog.create({
      userId: req.user._id,
      userName: req.user.name,
      role: req.user.role,
      action: 'FACULTY_EXAM_RESUME',
      entityType: 'TEST_ATTEMPT',
      entityId: attempt._id.toString(),
      instituteId: attempt.instituteId || req.user.instituteId,
      description: `Faculty ${req.user.name} resumed exam attempt for student ${effectiveStudentId} on test ${effectiveTestId}. Reason: ${reason || 'Session Unlocked'}`
    }).catch(err => console.error('[Audit Log Warning]', err.message));

    // 4. Emit Real-Time Socket Broadcasts to student
    if (req.io) {
      const payload = {
        attemptId: attempt.attemptId || attempt._id.toString(),
        _id: attempt._id.toString(),
        studentId: effectiveStudentId,
        testId: effectiveTestId,
        message: 'Faculty authorized exam resumption.'
      };

      if (attempt.attemptId) req.io.emit(`resume-exam-${attempt.attemptId}`, payload);
      req.io.emit(`resume-exam-${attempt._id.toString()}`, payload);
      req.io.emit(`resume-exam-${effectiveTestId}`, payload);
      req.io.emit('student-exam-resumed', payload);

      const chatPayload = {
        attemptId: attempt.attemptId || attempt._id.toString(),
        sender: req.user.name || 'Faculty Proctor',
        senderRole: 'FACULTY',
        message: resumeNote,
        timestamp
      };
      if (attempt.attemptId) req.io.emit(`chat-${attempt.attemptId}`, chatPayload);
      req.io.emit(`chat-${attempt._id.toString()}`, chatPayload);
      req.io.emit('global-chat-message', chatPayload);
    }

    return res.json({ message: `Exam attempt has been successfully resumed.`, attemptId: attempt.attemptId || attempt._id.toString() });
  } catch (error) {
    console.error('[Resume Exam Error]', error);
    return res.status(500).json({ message: error.message || 'Failed to resume exam' });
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

// @desc    Upload candidate live frame snapshot for live preview fallback
// @route   POST /api/proctoring/live-frame
// @access  Private (STUDENT)
const updateLiveFrame = async (req, res) => {
  try {
    const { attemptId, frameData } = req.body;
    if (!attemptId || !frameData) return res.status(400).json({ message: 'AttemptId and frameData required' });

    const isObjectId = mongoose.Types.ObjectId.isValid(attemptId);
    await TestAttempt.updateOne(
      {
        $or: [
          { attemptId },
          ...(isObjectId ? [{ _id: attemptId }] : [])
        ]
      },
      { $set: { liveFrame: frameData } }
    );

    return res.json({ success: true });
  } catch (error) {
    console.error('[Update Live Frame Error]', error);
    return res.status(500).json({ message: 'Failed to update live frame' });
  }
};

// @desc    Faculty Force Submit Exam Attempt & Publish Result with Full Explanation
// @route   POST /api/proctoring/force-submit
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const forceSubmitExam = async (req, res) => {
  try {
    const { attemptId, explanation } = req.body;
    if (!attemptId) return res.status(400).json({ message: 'AttemptId is required' });

    const isObjectId = mongoose.Types.ObjectId.isValid(attemptId);
    const attempt = await TestAttempt.findOne({
      $or: [
        { attemptId },
        ...(isObjectId ? [{ _id: attemptId }] : [])
      ]
    });

    if (!attempt) return res.status(404).json({ message: 'Exam attempt not found' });

    const now = new Date();
    const explanationText = explanation || 'Test force submitted & evaluated by Faculty Proctor.';

    attempt.status = 'SUBMITTED';
    attempt.submittedAt = now;
    attempt.submissionReason = 'FACULTY_TERMINATED';
    attempt.submittedByFaculty = true;
    attempt.submittedByFacultyName = req.user.name;
    attempt.facultyExplanation = explanationText;

    const test = await Test.findById(attempt.testId);

    // Calculate Marks & Score
    let totalMarksObtained = 0;
    let correctAnswers = 0;
    let incorrectAnswers = 0;
    let unansweredQuestions = 0;
    let attemptedQuestions = 0;
    const answerDetails = [];

    const totalQuestions = (attempt.questions && attempt.questions.length) || 0;

    for (const q of attempt.questions) {
      const originalQ = await Question.findById(q.questionId).catch(() => null);
      const qObj = originalQ || q;
      const options = (qObj.options && Array.isArray(qObj.options)) ? qObj.options : [];

      const hasAnswer = q.selectedOptionId ||
        (q.selectedOptionIds && q.selectedOptionIds.length > 0) ||
        (q.textAnswer && q.textAnswer.trim().length > 0);

      if (!hasAnswer) {
        unansweredQuestions++;
        const correctOptText = options.find(o => o.isCorrect)?.text || qObj.correctAnswer || 'N/A';
        answerDetails.push({
          questionId: q.questionId,
          questionText: q.questionText,
          questionType: q.questionType,
          studentAnswer: '(Not Answered)',
          correctAnswer: correctOptText,
          questionMarks: q.marks || 2,
          marksObtained: 0,
          answerStatus: 'UNANSWERED',
          submittedAt: now
        });
        continue;
      }

      attemptedQuestions++;
      let isCorrect = false;
      let correctAnswerText = qObj.correctAnswer || '';
      let studentAnswerText = q.textAnswer || '';

      if (q.selectedOptionId) {
        const selectedOpt = options.find(o => o.optionId === q.selectedOptionId);
        studentAnswerText = selectedOpt ? selectedOpt.text : q.selectedOptionId;
        const correctOpt = options.find(o => o.isCorrect);
        correctAnswerText = correctOpt ? correctOpt.text : (qObj.correctAnswer || '');
        if (selectedOpt && selectedOpt.isCorrect) isCorrect = true;
      }

      const qMarks = q.marks || 2;
      const qNeg = q.negativeMarks || 0;
      let marksAwarded = 0;

      if (isCorrect) {
        correctAnswers++;
        marksAwarded = qMarks;
      } else {
        incorrectAnswers++;
        marksAwarded = -qNeg;
      }

      totalMarksObtained += marksAwarded;

      answerDetails.push({
        questionId: q.questionId,
        questionText: q.questionText,
        questionType: q.questionType,
        studentAnswer: studentAnswerText,
        correctAnswer: correctAnswerText,
        questionMarks: qMarks,
        marksObtained: Number(marksAwarded.toFixed(2)),
        answerStatus: isCorrect ? 'CORRECT' : 'INCORRECT',
        submittedAt: now
      });
    }

    const totalMarksPossible = attempt.totalMarks || test?.totalMarks || (totalQuestions * 2);
    const finalMarks = Math.max(0, Number(totalMarksObtained.toFixed(2)));
    const percentage = totalMarksPossible > 0 ? Number(((finalMarks / totalMarksPossible) * 100).toFixed(2)) : 0;
    const passingPct = test?.passingPercentage || 40;
    const passed = percentage >= passingPct;

    let grade = 'F';
    if (percentage >= 90) grade = 'A+';
    else if (percentage >= 80) grade = 'A';
    else if (percentage >= 70) grade = 'B';
    else if (percentage >= 60) grade = 'C';
    else if (percentage >= 50) grade = 'D';

    attempt.score = finalMarks;
    attempt.totalMarks = totalMarksPossible;
    attempt.passed = passed;
    await attempt.save();

    // Create / Publish Result Document directly in MongoDB
    let userObj = await User.findById(attempt.studentId);
    let studentObj = await Student.findOne({ userId: attempt.studentId });
    const studentName = userObj?.name || studentObj?.name || 'Candidate';

    let resultObj = await Result.findOne({ attemptId: attempt.attemptId });
    if (!resultObj) {
      resultObj = new Result({
        attemptId: attempt.attemptId,
        studentId: attempt.studentId,
        testId: attempt.testId,
        instituteId: attempt.instituteId || test?.instituteId,
        studentName,
        testName: test?.testName || 'Proctored Examination'
      });
    }

    resultObj.status = 'RESULT_PUBLISHED';
    resultObj.published = true;
    resultObj.publishedAt = now;
    resultObj.publishedBy = req.user.name || 'Faculty Proctor';
    resultObj.publishedById = req.user._id;
    resultObj.facultyReviewNote = explanationText;
    resultObj.totalQuestions = totalQuestions;
    resultObj.attemptedQuestions = attemptedQuestions;
    resultObj.correctAnswers = correctAnswers;
    resultObj.incorrectAnswers = incorrectAnswers;
    resultObj.unansweredQuestions = unansweredQuestions;
    resultObj.totalMarks = totalMarksPossible;
    resultObj.marksObtained = finalMarks;
    resultObj.score = finalMarks;
    resultObj.percentage = percentage;
    resultObj.grade = grade;
    resultObj.passed = passed;
    resultObj.answerDetails = answerDetails;

    await resultObj.save();

    await AuditLog.create({
      userId: req.user._id,
      userName: req.user.name,
      role: req.user.role,
      action: 'FACULTY_FORCE_SUBMIT_RESULT',
      entityType: 'TEST_ATTEMPT',
      entityId: attempt._id.toString(),
      instituteId: attempt.instituteId,
      description: `Faculty ${req.user.name} force-submitted exam attempt for ${studentName} and PUBLISHED result. Score: ${finalMarks}/${totalMarksPossible}. Note: ${explanationText}`
    }).catch(() => null);

    // Socket Broadcasts
    if (req.io) {
      const payload = {
        attemptId: attempt.attemptId,
        explanation: explanationText,
        submittedBy: req.user.name,
        resultId: resultObj._id.toString()
      };
      req.io.emit(`student-exam-submitted-force-${attempt.attemptId}`, payload);
      req.io.emit('student-submitted', { attemptId: attempt.attemptId, studentName });

      const chatPayload = {
        attemptId: attempt.attemptId,
        sender: req.user.name || 'Faculty Proctor',
        senderRole: 'FACULTY',
        message: `📝 TEST FORCE-SUBMITTED & PUBLISHED by ${req.user.name}.\nOfficial Explanation: ${explanationText}`,
        timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      req.io.emit(`chat-${attempt.attemptId}`, chatPayload);
      req.io.emit('global-chat-message', chatPayload);
    }

    return res.json({
      message: 'Exam attempt submitted and official result published immediately to student.',
      result: resultObj,
      attempt
    });
  } catch (error) {
    console.error('[Force Submit Error]', error);
    return res.status(500).json({ message: 'Failed to force submit exam: ' + error.message });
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
  getPostExamReport,
  updateLiveFrame,
  forceSubmitExam
};
