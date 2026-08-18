const Test = require('../models/Test');
const Question = require('../models/Question');
const TestAttempt = require('../models/TestAttempt');
const ExamSession = require('../models/ExamSession');
const Result = require('../models/Result');
const Certificate = require('../models/Certificate');
const AuditLog = require('../models/AuditLog');
const ProctoringEvent = require('../models/ProctoringEvent');

// Helper array shuffler (Fisher-Yates)
const shuffleArray = (array) => {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

// @desc    Start / Resume Exam Attempt
// @route   POST /api/student/exams/:testId/start
// @access  Private (STUDENT)
const startExam = async (req, res) => {
  try {
    const { testId } = req.params;
    const studentId = req.user._id;

    const test = await Test.findById(testId);
    if (!test) {
      return res.status(404).json({ message: 'Examination not found in database.' });
    }

    if (req.user.status === 'Blocked' || req.user.status === 'Suspended') {
      return res.status(403).json({
        message: 'Account Blocked — Your candidate account has been suspended by Faculty/Institute Administrator. You are not authorized to start or launch examinations.',
        isBlocked: true
      });
    }

    const now = new Date();
    const testStartDate = new Date(test.startDate);
    const testEndDate = new Date(test.endDate || new Date(testStartDate.getTime() + ((test.durationMinutes || 60) * 60000)));

    // ── Atomic guard: look up the latest attempt for this student & test ────────
    let attempt = await TestAttempt.findOne({ studentId, testId: test._id }).sort({ createdAt: -1 });

    // Strictly check if candidate attempt is TERMINATED — block exam access & force lockout
    if (attempt && attempt.status === 'TERMINATED') {
      return res.status(400).json({
        message: 'Your exam has been terminated by the faculty. You cannot continue until your exam is resumed by an authorized faculty member.',
        attemptId: attempt.attemptId,
        status: 'TERMINATED',
        canResume: false
      });
    }

    // Strictly check if candidate attempt is SUBMITTED or AUTO_SUBMITTED
    if (attempt && (attempt.status === 'SUBMITTED' || attempt.status === 'AUTO_SUBMITTED')) {
      return res.status(400).json({
        message: 'Examination already completed and submitted. Reattempts are strictly not permitted.',
        attemptId: attempt.attemptId,
        status: attempt.status,
        canResume: false
      });
    }

    // Gate timing checks only when no prior attempt exists
    if (!attempt) {
      if (now < testStartDate) {
        return res.status(400).json({
          message: `Examination window has not opened yet. Scheduled start time is ${testStartDate.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.`
        });
      }
      if (now > testEndDate) {
        return res.status(400).json({
          message: `Examination window closed on ${testEndDate.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}. You missed the scheduled examination deadline.`
        });
      }
    }

    // Register / update active session lock (avoid unique key collision on sessionId)
    const newSessionId = `SESS-${Date.now()}-${Math.random().toString(36).substr(2, 8)}`;
    const existingSession = await ExamSession.findOne({ studentId, testId: test._id });
    if (existingSession) {
      existingSession.sessionId = newSessionId;
      existingSession.active = true;
      await existingSession.save().catch(err => console.error('[Session Update Warning]', err.message));
    } else {
      await ExamSession.create({ studentId, testId: test._id, sessionId: newSessionId, active: true }).catch(err =>
        console.error('[Session Create Warning]', err.message)
      );
    }

    // If snapshot already exists (e.g. page refresh / resumption), return exact same snapshot!
    if (attempt && attempt.status === 'IN_PROGRESS') {
      let remainingSeconds = Math.max(0, Math.floor((new Date(attempt.expiresAt) - new Date()) / 1000));
      if (remainingSeconds <= 0) {
        attempt.expiresAt = new Date(Date.now() + (test.durationMinutes || 60) * 60000);
        await attempt.save().catch(() => {});
        remainingSeconds = (test.durationMinutes || 60) * 60;
      }
      return res.json({
        resumed: true,
        attemptId: attempt.attemptId,
        test: {
          _id: test._id,
          testName: test.testName,
          subject: test.subject,
          durationMinutes: test.durationMinutes || 60,
          totalMarks: test.totalMarks || 100,
          securityConfig: test.securityConfig
        },
        questions: attempt.questions,
        remainingSeconds
      });
    }

    // Generate NEW Question Snapshot
    let rawQuestions = [];
    if (test.questions && test.questions.length > 0) {
      rawQuestions = await Question.find({ _id: { $in: test.questions } });
    }

    if (rawQuestions.length === 0) {
      rawQuestions = await Question.find({ instituteId: test.instituteId }).limit(test.questionCount || 10);
    }

    if (rawQuestions.length === 0) {
      rawQuestions = await Question.find({}).limit(10);
    }

    if (rawQuestions.length === 0) {
      return res.status(400).json({ message: 'No questions currently available for this examination in the Question Bank.' });
    }

    if (test.shuffleQuestions) {
      rawQuestions = shuffleArray(rawQuestions);
    }

    const attemptQuestions = rawQuestions.map((q, idx) => {
      let optionsList = (q.options || []).map(opt => ({
        optionId: opt.optionId,
        text: opt.text
      }));

      if (test.shuffleOptions && optionsList.length > 0) {
        optionsList = shuffleArray(optionsList);
      }

      const qType = (q.questionType || 'MCQ_SINGLE').toUpperCase();
      const hasOptions = optionsList.length > 0;
      let sec = 'Section A';
      if (qType === 'CODING') {
        sec = 'Section C';
      } else if (['FILL_BLANK', 'TRUE_FALSE', 'SUBJECTIVE', 'DESCRIPTIVE', 'COMPREHENSION'].includes(qType)) {
        sec = 'Section B';
      } else if (['MCQ_SINGLE', 'MCQ_MULTI'].includes(qType) || hasOptions) {
        sec = 'Section A';
      } else if (q.section === 'Section A' || q.section === 'Section B' || q.section === 'Section C') {
        sec = q.section;
      }

      return {
        questionId: q._id,
        attemptQuestionId: `AQ-${idx + 1}-${q._id}`,
        questionText: q.questionText,
        questionType: q.questionType || 'MCQ_SINGLE',
        section: sec,
        options: optionsList,
        marks: q.marks || test.marksPerQuestion || 2,
        negativeMarks: q.negativeMarks || test.negativeMarkValue || 0.5
      };
    });

    const attemptId = `ATT-${Date.now()}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
    const startedAt = new Date();
    const durationMins = test.durationMinutes || 60;
    const expiresAt = new Date(startedAt.getTime() + durationMins * 60 * 1000);

    try {
      attempt = await TestAttempt.create({
        attemptId,
        studentId,
        testId: test._id,
        instituteId: test.instituteId || req.user.instituteId,
        startedAt,
        expiresAt,
        status: 'IN_PROGRESS',
        questions: attemptQuestions,
        totalMarks: test.totalMarks || (attemptQuestions.length * 2)
      });
    } catch (createErr) {
      // Duplicate-key: a concurrent request already created the attempt. Recover gracefully.
      if (createErr.code === 11000) {
        attempt = await TestAttempt.findOne({ studentId, testId: test._id, status: 'IN_PROGRESS' });
        if (!attempt) {
          return res.status(500).json({ message: 'Failed to create exam attempt. Please try again.' });
        }
      } else {
        throw createErr;
      }
    }

    await AuditLog.create({
      userId: studentId,
      userName: req.user.name,
      role: 'STUDENT',
      action: 'START_EXAM',
      entityType: 'TEST',
      entityId: test._id.toString(),
      instituteId: test.instituteId,
      description: `Student ${req.user.name} initiated examination '${test.testName}'`
    }).catch(() => null);

    const remainingSeconds = Math.max(0, Math.floor((new Date(expiresAt) - new Date()) / 1000));

    return res.json({
      resumed: false,
      attemptId: attempt.attemptId,
      test: {
        _id: test._id,
        testName: test.testName,
        subject: test.subject,
        durationMinutes: durationMins,
        totalMarks: test.totalMarks || (attemptQuestions.length * 2),
        securityConfig: test.securityConfig
      },
      questions: attemptQuestions,
      remainingSeconds
    });

  } catch (error) {
    console.error('[Start Exam Error]', error);
    return res.status(500).json({ message: error.message || 'Failed to initiate examination session' });
  }
};

// @desc    Get Pre-Check Examination Details & Server Time Countdown
// @route   GET /api/student/exams/:testId/precheck
// @access  Private (STUDENT)
const getPreCheckDetails = async (req, res) => {
  try {
    const { testId } = req.params;
    const studentId = req.user._id;

    const test = await Test.findById(testId)
      .populate('facultyId', 'name email')
      .populate('instituteId', 'name code');

    if (!test) {
      return res.status(404).json({ message: 'Examination not found.' });
    }

    const now = new Date();
    const startDate = new Date(test.startDate);
    const endDate = new Date(test.endDate || new Date(startDate.getTime() + ((test.durationMinutes || 60) * 60000)));

    let examStatus = 'Upcoming';
    if (now >= startDate && now <= endDate) {
      examStatus = 'Live';
    } else if (now > endDate) {
      examStatus = 'Expired';
    } else {
      const diffMs = startDate.getTime() - now.getTime();
      if (diffMs <= 15 * 60 * 1000) {
        examStatus = 'Starting Soon';
      }
    }

    const existingAttempt = await TestAttempt.findOne({ studentId, testId: test._id });
    if (existingAttempt) {
      if (existingAttempt.status === 'SUBMITTED' || existingAttempt.status === 'AUTO_SUBMITTED') {
        examStatus = 'Completed';
      } else if (existingAttempt.status === 'TERMINATED') {
        examStatus = 'Terminated';
      }
    }

    return res.json({
      test: {
        _id: test._id,
        testName: test.testName,
        subject: test.subject,
        facultyName: test.facultyId ? test.facultyId.name : 'Faculty Proctor',
        instituteName: test.instituteId ? test.instituteId.name : 'Institute',
        startDate: test.startDate,
        endDate: test.endDate,
        durationMinutes: test.durationMinutes || 60,
        questionCount: test.questionCount || (test.questions ? test.questions.length : 10),
        totalMarks: test.totalMarks || 100,
        passingPercentage: test.passingPercentage || 40,
        negativeMarking: test.negativeMarking,
        negativeMarkValue: test.negativeMarkValue || 0.5,
        securityConfig: test.securityConfig || {
          cameraRequired: true,
          micRequired: true,
          fullScreenRequired: true,
          screenShareRequired: true,
          tabSwitchDetection: true,
          focusLossDetection: true,
          proctoringRequired: true,
          maxViolationsBeforeTermination: 3
        }
      },
      serverTime: now,
      examStatus,
      existingAttemptStatus: existingAttempt ? existingAttempt.status : null,
      existingAttemptId: existingAttempt ? existingAttempt.attemptId : null,
      canStart: (examStatus === 'Live' || examStatus === 'Starting Soon') && (!existingAttempt || existingAttempt.status === 'IN_PROGRESS')
    });
  } catch (error) {
    console.error('[PreCheck Error]', error);
    return res.status(500).json({ message: 'Failed to fetch examination precheck details' });
  }
};

// @desc    Get Active Attempt for Instant Crash / Refresh Recovery
// @route   GET /api/student/exams/active
// @access  Private (STUDENT)
const getActiveAttempt = async (req, res) => {
  try {
    const studentId = req.user._id;
    const activeAttempt = await TestAttempt.findOne({
      studentId,
      status: 'IN_PROGRESS'
    }).populate('testId', 'testName subject durationMinutes totalMarks securityConfig');

    if (!activeAttempt) {
      return res.json({ hasActiveAttempt: false });
    }

    const remainingSeconds = Math.max(0, Math.floor((new Date(activeAttempt.expiresAt) - new Date()) / 1000));
    return res.json({
      hasActiveAttempt: true,
      attemptId: activeAttempt.attemptId,
      test: activeAttempt.testId,
      questions: activeAttempt.questions,
      remainingSeconds
    });
  } catch (error) {
    console.error('[Get Active Attempt Error]', error);
    return res.status(500).json({ message: 'Failed to check active attempt' });
  }
};

// @desc    Session Heartbeat Endpoint
// @route   POST /api/student/exams/attempts/:attemptId/heartbeat
// @access  Private (STUDENT)
const handleHeartbeat = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const attempt = await TestAttempt.findOne({ attemptId, studentId: req.user._id });
    if (!attempt || attempt.status !== 'IN_PROGRESS') {
      return res.status(400).json({ message: 'No active attempt' });
    }

    await ExamSession.updateOne(
      { studentId: req.user._id, testId: attempt.testId, active: true },
      { lastHeartbeat: new Date() }
    );

    const remainingSeconds = Math.max(0, Math.floor((new Date(attempt.expiresAt) - new Date()) / 1000));
    return res.json({ success: true, remainingSeconds });
  } catch (error) {
    return res.status(500).json({ message: 'Heartbeat failed' });
  }
};

// @desc    Auto Save Answer / Sync Timer in MongoDB
// @route   POST /api/student/attempts/:attemptId/answer
// @access  Private (STUDENT)
const saveAnswer = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const { 
      attemptQuestionId, 
      questionId, 
      selectedOptionId, 
      selectedOptionIds, 
      textAnswer, 
      isMarkedForReview,
      markedForReview 
    } = req.body;

    const attempt = await TestAttempt.findOne({ attemptId, studentId: req.user._id });
    if (!attempt || attempt.status !== 'IN_PROGRESS') {
      return res.status(400).json({ message: 'Exam attempt not active or already submitted' });
    }

    const now = new Date();
    if (now > new Date(attempt.expiresAt)) {
      attempt.status = 'AUTO_SUBMITTED';
      await attempt.save();
      return res.status(400).json({ message: 'Exam duration expired. Attempt auto-submitted.' });
    }

    // Match by attemptQuestionId or questionId
    const targetQuestion = attempt.questions.find(q => 
      (attemptQuestionId && q.attemptQuestionId === attemptQuestionId) ||
      (questionId && q.questionId.toString() === questionId.toString())
    );

    if (targetQuestion) {
      if (selectedOptionId !== undefined) {
        targetQuestion.selectedOptionId = selectedOptionId;
        const matchedOpt = (targetQuestion.options || []).find(o => o.optionId === selectedOptionId);
        targetQuestion.selectedAnswer = matchedOpt ? matchedOpt.text : selectedOptionId;
      }
      if (selectedOptionIds !== undefined) {
        targetQuestion.selectedOptionIds = selectedOptionIds;
      }
      if (textAnswer !== undefined) {
        targetQuestion.textAnswer = textAnswer;
        if (textAnswer && textAnswer.trim().length > 0) {
          targetQuestion.selectedAnswer = textAnswer;
        }
      }

      const reviewFlag = isMarkedForReview !== undefined ? isMarkedForReview : markedForReview;
      if (reviewFlag !== undefined) {
        targetQuestion.isMarkedForReview = Boolean(reviewFlag);
        targetQuestion.markedForReview = Boolean(reviewFlag);
      }

      const hasAnswer = (targetQuestion.selectedOptionId && targetQuestion.selectedOptionId !== '') ||
        (targetQuestion.selectedOptionIds && targetQuestion.selectedOptionIds.length > 0) ||
        (targetQuestion.textAnswer && targetQuestion.textAnswer.trim().length > 0);

      targetQuestion.answerStatus = hasAnswer ? 'ANSWERED' : 'UNANSWERED';
      if (!targetQuestion.selectedAt && hasAnswer) {
        targetQuestion.selectedAt = now;
      }
      targetQuestion.lastUpdatedAt = now;
      targetQuestion.answeredAt = now;
    }

    await attempt.save();

    const remainingSeconds = Math.max(0, Math.floor((new Date(attempt.expiresAt) - new Date()) / 1000));
    return res.json({ 
      success: true, 
      savedToMongoDB: true,
      remainingSeconds 
    });
  } catch (error) {
    console.error('[Save Answer Error]', error);
    return res.status(500).json({ message: 'Failed to save answer to MongoDB' });
  }
};

// @desc    Submit Exam & Calculate Result
// @route   POST /api/student/attempts/:attemptId/submit
// @access  Private (STUDENT)
const submitExam = async (req, res) => {
  try {
    const { attemptId } = req.params;

    const attempt = await TestAttempt.findOne({ attemptId, studentId: req.user._id });
    if (!attempt) return res.status(404).json({ message: 'Attempt not found' });

    if (attempt.status === 'SUBMITTED' || attempt.status === 'AUTO_SUBMITTED') {
      return res.json({
        message: 'Exam already submitted successfully.',
        submitted: true,
        status: 'RESULT_PENDING_REVIEW'
      });
    }

    const test = await Test.findById(attempt.testId).populate('facultyId', 'name email');

    // SERVER-SIDE AUTOMATIC EVALUATION & ANSWER RECORDING
    let score = 0;
    let correctAnswers = 0;
    let incorrectAnswers = 0;
    let unansweredQuestions = 0;
    let attemptedQuestions = 0;
    let negativeMarksApplied = 0;
    const answerDetails = [];

    const totalQuestions = (attempt.questions && attempt.questions.length) || 0;

    for (const q of attempt.questions) {
      const originalQ = await Question.findById(q.questionId);
      const qObj = originalQ || q;
      const options = (qObj.options && Array.isArray(qObj.options)) ? qObj.options : [];

      const hasAnswer = q.selectedOptionId ||
        (q.selectedOptionIds && q.selectedOptionIds.length > 0) ||
        (q.textAnswer && q.textAnswer.trim().length > 0);

      const qType = (qObj.questionType || q.questionType || 'MCQ_SINGLE').toUpperCase();
      const isManualEval = ['DESCRIPTIVE', 'ESSAY', 'LONG_ANSWER'].some(t => qType.includes(t));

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
          submittedAt: new Date()
        });
        continue;
      }

      attemptedQuestions++;
      let isCorrect = false;
      let correctAnswerText = qObj.correctAnswer || '';
      let studentAnswerText = q.textAnswer || q.selectedOptionId || '';

      if (isManualEval) {
        studentAnswerText = q.textAnswer || '';
        correctAnswerText = qObj.correctAnswer || 'Subjective Evaluation Required';
        answerDetails.push({
          questionId: q.questionId,
          questionText: q.questionText,
          questionType: q.questionType,
          studentAnswer: studentAnswerText,
          correctAnswer: correctAnswerText,
          questionMarks: q.marks || 2,
          marksObtained: 0,
          answerStatus: 'PENDING_MANUAL',
          submittedAt: new Date()
        });
        continue;
      }

      if (['FILL_BLANK', 'FILL_IN_BLANK', 'CODING', 'SHORT_ANSWER'].some(t => qType.includes(t))) {
        correctAnswerText = qObj.correctAnswer || '';
        studentAnswerText = q.textAnswer || '';
        if (studentAnswerText && correctAnswerText &&
          studentAnswerText.trim().toLowerCase() === correctAnswerText.trim().toLowerCase()) {
          isCorrect = true;
        }
      } else {
        const correctOpt = options.find(opt => opt.isCorrect);
        const studentOpt = options.find(opt => opt.optionId === q.selectedOptionId);
        if (correctOpt && q.selectedOptionId === correctOpt.optionId) {
          isCorrect = true;
        }
        correctAnswerText = correctOpt?.text || qObj.correctAnswer || '';
        studentAnswerText = studentOpt?.text || q.selectedOptionId || q.textAnswer || '';
      }

      let marksAwarded = 0;
      let ansStatus = 'INCORRECT';

      if (isCorrect) {
        score += (q.marks || 2);
        correctAnswers++;
        marksAwarded = (q.marks || 2);
        ansStatus = 'CORRECT';
      } else {
        incorrectAnswers++;
        if (test && test.negativeMarking) {
          score -= (q.negativeMarks || 0);
          negativeMarksApplied += (q.negativeMarks || 0);
          marksAwarded = -(q.negativeMarks || 0);
        }
      }

      answerDetails.push({
        questionId: q.questionId,
        questionText: q.questionText,
        questionType: q.questionType,
        studentAnswer: studentAnswerText,
        correctAnswer: correctAnswerText,
        questionMarks: q.marks || 2,
        marksObtained: marksAwarded,
        answerStatus: ansStatus,
        submittedAt: new Date()
      });
    }

    score = Math.max(0, Number(score.toFixed(2)));
    const totalMarks = (test && test.totalMarks) || (totalQuestions * 2) || 100;
    const percentage = Number(((score / totalMarks) * 100).toFixed(2));
    const passed = percentage >= ((test && test.passingPercentage) || 40);

    // Compute letter grade
    let grade = 'F';
    if (percentage >= 90) grade = 'A+';
    else if (percentage >= 80) grade = 'A';
    else if (percentage >= 70) grade = 'B';
    else if (percentage >= 60) grade = 'C';
    else if (percentage >= 50) grade = 'D';

    // Save attempt with computed status
    attempt.status = 'SUBMITTED';
    attempt.submittedAt = new Date();
    attempt.score = score;
    attempt.totalMarks = totalMarks;
    attempt.passed = passed;
    await attempt.save();

    // Release session lock
    await ExamSession.updateOne(
      { studentId: req.user._id, testId: attempt.testId, active: true },
      { active: false }
    );

    // Create / Update Result with status: 'RESULT_PENDING_REVIEW'
    const existingResult = await Result.findOne({ attemptId: attempt.attemptId });
    if (!existingResult) {
      await Result.create({
        attemptId: attempt.attemptId,
        studentId: req.user._id,
        studentName: req.user.name,
        studentEmail: req.user.email,
        instituteId: attempt.instituteId || (test && test.instituteId) || req.user.instituteId,
        facultyId: test?.facultyId?._id || test?.facultyId,
        testId: attempt.testId,
        testName: test ? test.testName : 'Examination',
        
        totalQuestions,
        attemptedQuestions,
        correctAnswers,
        incorrectAnswers,
        unansweredQuestions,

        totalMarks,
        marksObtained: score,
        score,
        percentage,
        grade,
        passed,
        negativeMarksApplied,

        status: 'RESULT_PENDING_REVIEW',
        published: false,
        answerDetails,
        violationCount: attempt.violationCount || 0,
        violations: attempt.violations || [],
        terminationReason: attempt.terminationReason || ''
      });
    }

    await AuditLog.create({
      userId: req.user._id,
      userName: req.user.name,
      role: 'STUDENT',
      action: 'SUBMIT_EXAM',
      entityType: 'TEST',
      entityId: attempt.testId.toString(),
      instituteId: attempt.instituteId,
      description: `Student ${req.user.name} submitted exam '${test ? test.testName : 'Exam'}'. Attempt ID: ${attempt.attemptId}. Status: RESULT_PENDING_REVIEW.`
    }).catch(() => null);

    // Return ONLY a submission acknowledgement — score hidden until faculty publishes
    return res.json({
      message: 'Your test has been submitted successfully. Your result will be available after faculty review and publication.',
      submitted: true,
      status: 'RESULT_PENDING_REVIEW'
    });

  } catch (error) {
    console.error('[Submit Exam Error]', error);
    return res.status(500).json({ message: 'Failed to submit examination' });
  }
};

// @desc    Report Hard Security Violation (Fullscreen Exit, Screen-Share Interruption, etc.)
// @route   POST /api/student/attempts/:attemptId/security-event
// @access  Private (STUDENT)
const reportSecurityEvent = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const { eventType, metadata } = req.body;
    const studentId = req.user._id;

    const attempt = await TestAttempt.findOne({ attemptId, studentId });
    if (!attempt) {
      return res.status(404).json({ message: 'Exam attempt record not found.' });
    }

    const test = await Test.findById(attempt.testId);

    // If attempt is already terminated or submitted, return clean payload
    if (attempt.status !== 'IN_PROGRESS') {
      return res.json({
        success: false,
        message: 'Exam attempt is already closed or terminated.',
        status: attempt.status,
        terminationReason: attempt.terminationReason || 'SECURITY_POLICY'
      });
    }

    // 1. Create immutable ProctoringEvent log in MongoDB
    const serverTime = new Date();
    await ProctoringEvent.create({
      attemptId: attempt.attemptId,
      testId: attempt.testId,
      studentId,
      instituteId: attempt.instituteId,
      eventType: eventType || 'SECURITY_VIOLATION',
      severity: 'CRITICAL',
      detectedAt: req.body.timestamp ? new Date(req.body.timestamp) : serverTime,
      serverTime,
      metadata: metadata || {},
      automaticAction: 'TERMINATE'
    }).catch(err => console.error('[ProctoringEvent Create Error]', err.message));

    // 2. HARD SECURITY RULES: Immediately terminate attempt
    attempt.status = 'TERMINATED';
    attempt.terminationReason = eventType || 'SECURITY_POLICY_VIOLATION';
    attempt.terminatedBy = 'SECURITY_POLICY';
    attempt.submittedAt = serverTime;
    attempt.submissionReason = 'POLICY_TERMINATED';
    await attempt.save();

    // 3. Deactivate ExamSession
    await ExamSession.updateOne(
      { studentId, testId: attempt.testId },
      { active: false }
    ).catch(err => console.error('[Session Deactivate Warning]', err.message));

    // 4. Emit Socket.IO real-time alert to faculty room
    const io = req.app.get('socketio');
    if (io) {
      const payload = {
        attemptId: attempt.attemptId,
        testId: attempt.testId.toString(),
        testName: test ? test.testName : 'Examination',
        studentId: studentId.toString(),
        studentName: req.user.name,
        rollNumber: req.user.rollNumber || 'STU001',
        eventType: eventType || 'SECURITY_VIOLATION',
        reason: eventType,
        serverTime,
        status: 'TERMINATED'
      };
      io.to(`test_${attempt.testId}`).emit('security_violation_terminated', payload);
      io.to(`test_${attempt.testId}`).emit('proctoring_event', payload);
    }

    return res.json({
      success: true,
      terminated: true,
      status: 'TERMINATED',
      terminationReason: eventType,
      serverTime
    });
  } catch (error) {
    console.error('[Report Security Event Error]', error);
    return res.status(500).json({ message: error.message || 'Failed to process security event.' });
  }
};

module.exports = {
  getPreCheckDetails,
  getActiveAttempt,
  startExam,
  handleHeartbeat,
  saveAnswer,
  submitExam,
  reportSecurityEvent
};
