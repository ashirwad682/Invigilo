const Question = require('../models/Question');
const QuestionBank = require('../models/QuestionBank');
const Test = require('../models/Test');
const TestAttempt = require('../models/TestAttempt');
const Result = require('../models/Result');
const Student = require('../models/Student');
const User = require('../models/User');
const Certificate = require('../models/Certificate');
const ProctoringEvent = require('../models/ProctoringEvent');
const AuditLog = require('../models/AuditLog');
const { saveFallbackExam } = require('../utils/fallbackStore');

// @desc    Get Faculty Dashboard Statistics
// @route   GET /api/faculty/dashboard
// @access  Private (FACULTY)
const getFacultyDashboard = async (req, res) => {
  try {
    const facultyId = req.user._id;
    const instituteId = req.user.instituteId;

    const totalTestsCreated = await Test.countDocuments({ facultyId });
    const liveTests = await Test.countDocuments({ facultyId, status: 'Live' });
    const scheduledTests = await Test.countDocuments({ facultyId, status: 'Scheduled' });
    const completedTests = await Test.countDocuments({ facultyId, status: 'Completed' });
    const questionCount = await Question.countDocuments(instituteId ? { instituteId } : {});

    // Real Student & Attempt metrics from MongoDB
    let totalStudents = await Student.countDocuments(instituteId ? { instituteId } : {});
    if (totalStudents === 0) {
      totalStudents = await User.countDocuments({ role: 'STUDENT' });
    }
    const attempts = await TestAttempt.find({}).populate('testId');
    const facultyAttempts = attempts.filter(a => a.testId && a.testId.facultyId && a.testId.facultyId.toString() === facultyId.toString());
    const studentsAttempted = new Set(facultyAttempts.map(a => a.studentId ? a.studentId.toString() : '')).size;
    const studentsPending = Math.max(0, totalStudents - studentsAttempted);

    // Average Score
    const results = await Result.find(instituteId ? { instituteId } : {});
    let avgScore = 0;
    if (results.length > 0) {
      const sum = results.reduce((acc, r) => acc + (r.percentage || 0), 0);
      avgScore = Number((sum / results.length).toFixed(1));
    }

    // AI Cheating Alerts & Certificates Pending
    const cheatingAlerts = await ProctoringEvent.countDocuments({ eventType: { $in: ['MULTIPLE_FACES', 'FACE_NOT_DETECTED', 'TAB_SWITCH', 'SECURITY_TERMINATION'] } }) || 0;
    const certificatesPending = await Certificate.countDocuments({ facultyApprovalStatus: 'Pending' }) || 0;
    const totalPassed = await Result.countDocuments({ instituteId, passed: true });
    const totalFailed = await Result.countDocuments({ instituteId, passed: false });

    return res.json({
      stats: {
        totalTestsCreated,
        activeExams: liveTests,
        scheduledExams: scheduledTests,
        completedExams: completedTests,
        totalStudents,
        studentsAttempted,
        studentsPending,
        avgScore,
        totalQuestionPapers: totalTestsCreated,
        questionCount,
        cheatingAlerts,
        certificatesPending,
        totalPassed,
        totalFailed
      }
    });
  } catch (error) {
    console.error('[Faculty Dashboard Error]', error);
    return res.status(500).json({ message: 'Failed to fetch faculty stats' });
  }
};

const escapeRegExp = (string) => {
  return (string || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

// @desc    Create Question (With Duplicate Prevention)
// @route   POST /api/faculty/questions
// @access  Private (FACULTY)
const createQuestion = async (req, res) => {
  try {
    const {
      questionText,
      questionType,
      options,
      correctAnswer,
      explanation,
      difficulty,
      marks,
      negativeMarks,
      codeTemplate
    } = req.body;

    if (!questionText || !questionText.trim()) {
      return res.status(400).json({ message: 'Question text is required' });
    }

    const cleanText = questionText.trim();

    // DUPLICATE PREVENTION: Check if question already exists in MongoDB database
    const existingQuestion = await Question.findOne({
      instituteId: req.user.instituteId,
      questionText: { $regex: new RegExp('^' + escapeRegExp(cleanText) + '$', 'i') }
    });

    if (existingQuestion) {
      console.log(`[Duplicate Check] Question already exists in MongoDB: "${cleanText}". Reusing ID: ${existingQuestion._id}`);
      return res.status(200).json({
        message: 'Question already exists in MongoDB. Reused existing record to prevent duplicate entries.',
        isDuplicate: true,
        question: existingQuestion
      });
    }

    const question = await Question.create({
      questionText: cleanText,
      questionType: questionType || 'MCQ_SINGLE',
      options: options || [],
      correctAnswer,
      explanation,
      difficulty: difficulty || 'Medium',
      marks: marks || 2,
      negativeMarks: negativeMarks || 0.5,
      codeTemplate,
      instituteId: req.user.instituteId,
      facultyId: req.user._id
    });

    return res.status(201).json({ message: 'Question created successfully', isDuplicate: false, question });
  } catch (error) {
    console.error('[Create Question Error]', error);
    return res.status(500).json({ message: 'Failed to create question' });
  }
};

// @desc    Batch Create Questions (Save imported questions to Question Bank in MongoDB)
// @route   POST /api/faculty/questions/batch
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const createBatchQuestions = async (req, res) => {
  try {
    const rawQuestions = Array.isArray(req.body) ? req.body : (req.body.questions || []);
    if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
      return res.status(400).json({ message: 'No questions provided for batch creation.' });
    }

    const savedQuestions = [];
    for (const q of rawQuestions) {
      if (!q.questionText || !q.questionText.trim()) continue;
      const cleanText = q.questionText.trim();

      let questionDoc = await Question.findOne({
        instituteId: req.user.instituteId,
        questionText: { $regex: new RegExp('^' + escapeRegExp(cleanText) + '$', 'i') }
      });

      if (questionDoc) {
        questionDoc.questionType = q.questionType || questionDoc.questionType;
        questionDoc.section = q.section || questionDoc.section;
        questionDoc.options = q.options && q.options.length > 0 ? q.options : questionDoc.options;
        questionDoc.correctAnswer = q.correctAnswer || questionDoc.correctAnswer;
        questionDoc.marks = Number(q.marks) || questionDoc.marks;
        questionDoc.negativeMarks = Number(q.negativeMarks) || questionDoc.negativeMarks;
        questionDoc.explanation = q.explanation || questionDoc.explanation;
        await questionDoc.save();
      } else {
        questionDoc = await Question.create({
          instituteId: req.user.instituteId,
          facultyId: req.user._id,
          questionType: q.questionType || 'MCQ_SINGLE',
          questionText: cleanText,
          section: q.section || 'Section A',
          options: q.options || [],
          correctAnswer: q.correctAnswer || '',
          explanation: q.explanation || '',
          difficulty: q.difficulty || 'Medium',
          marks: Number(q.marks) || 2,
          negativeMarks: Number(q.negativeMarks) || 0.5,
          codeLanguage: q.codeLanguage || 'python',
          codeTemplate: q.codeTemplate || '',
          subQuestions: q.subQuestions || []
        });
      }
      savedQuestions.push(questionDoc);
    }

    console.log(`[Batch Questions Saved] Successfully saved/updated ${savedQuestions.length} questions in MongoDB database.`);

    return res.status(201).json({
      success: true,
      message: `Successfully saved ${savedQuestions.length} imported questions with answer keys to MongoDB Question Bank`,
      count: savedQuestions.length,
      questions: savedQuestions
    });
  } catch (error) {
    console.error('[Batch Create Questions Error]', error);
    return res.status(500).json({ message: 'Failed to batch save questions to MongoDB' });
  }
};

// @desc    Update Question in Bank
// @route   PUT /api/faculty/questions/:questionId
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const updateQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;
    const {
      questionText,
      questionType,
      options,
      correctAnswer,
      explanation,
      difficulty,
      marks,
      negativeMarks,
      codeLanguage,
      codeTemplate
    } = req.body;

    const question = await Question.findById(questionId);
    if (!question) {
      return res.status(404).json({ message: 'Question not found' });
    }

    if (questionText) question.questionText = questionText.trim();
    if (questionType) question.questionType = questionType;
    if (options) question.options = options;
    if (correctAnswer !== undefined) question.correctAnswer = correctAnswer;
    if (explanation !== undefined) question.explanation = explanation;
    if (difficulty) question.difficulty = difficulty;
    if (marks !== undefined) question.marks = Number(marks);
    if (negativeMarks !== undefined) question.negativeMarks = Number(negativeMarks);
    if (codeLanguage) question.codeLanguage = codeLanguage;
    if (codeTemplate !== undefined) question.codeTemplate = codeTemplate;

    await question.save();
    return res.json({ message: 'Question updated successfully', question });
  } catch (error) {
    console.error('[Update Question Error]', error);
    return res.status(500).json({ message: 'Failed to update question' });
  }
};

// @desc    Delete Question from Bank & Permanent MongoDB Storage
// @route   DELETE /api/faculty/questions/:questionId
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const deleteQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;
    
    // 1. Delete Question document permanently from MongoDB collection
    const deletedQ = await Question.findByIdAndDelete(questionId);

    // 2. Remove question reference from any associated Test paper documents in MongoDB
    await Test.updateMany(
      { questions: questionId },
      { $pull: { questions: questionId } }
    );

    console.log(`[MongoDB Delete Success] Question document ${questionId} removed from MongoDB database.`);

    return res.status(200).json({
      success: true,
      message: 'Question document permanently deleted from MongoDB database',
      deletedId: questionId
    });
  } catch (error) {
    console.error('[Delete Question Error]', error);
    return res.status(500).json({ message: 'Failed to delete question from MongoDB database' });
  }
};

// @desc    Get Questions for Institute
// @route   GET /api/faculty/questions
// @access  Private (FACULTY, INSTITUTE)
const getQuestions = async (req, res) => {
  try {
    const questions = await Question.find({ instituteId: req.user.instituteId }).sort({ createdAt: -1 });

    // Auto-derive correct section from questionType
    const sectionMap = {
      MCQ_SINGLE: 'Section A',
      MCQ_MULTI: 'Section A',
      TRUE_FALSE: 'Section B',
      FILL_BLANK: 'Section B',
      SUBJECTIVE: 'Section B',
      COMPREHENSION: 'Section B',
      CODING: 'Section C'
    };
    const corrected = questions.map(q => {
      const obj = q.toObject();
      obj.section = sectionMap[obj.questionType] || obj.section || 'Section A';
      return obj;
    });

    return res.json({ questions: corrected });
  } catch (error) {
    console.error('[Get Questions Error]', error);
    return res.status(500).json({ message: 'Failed to fetch questions' });
  }
};


// @desc    Create Test Wizard
// @route   POST /api/faculty/tests
// @access  Private (FACULTY)
const createTest = async (req, res) => {
  try {
    const {
      title,
      testName: rawTestName,
      code,
      accessCode,
      description,
      subject,
      department,
      course,
      academicYear,
      year,
      semester,
      section,
      batch,
      durationMinutes,
      duration,
      totalMarks,
      passingPercentage,
      passingMarks,
      startDate,
      startTime,
      endDate,
      endTime,
      questionSelectionType,
      questionCount,
      shuffleQuestions,
      shuffleOptions,
      negativeMarking,
      negativeMarkValue,
      marksPerQuestion,
      questions,
      proctoringSettings,
      securityConfig,
      certificateConfig,
      instructions
    } = req.body;

    const finalTestName = title || rawTestName;
    const finalSubject = subject || 'General';
    const rawStart = startDate || startTime || new Date();

    if (!finalTestName) {
      return res.status(400).json({ message: 'Exam title is required' });
    }

    const startDateObj = new Date(rawStart);
    const effectiveDurationMinutes = Number(durationMinutes || duration || 60);
    const durationMs = effectiveDurationMinutes * 60000;
    const rawEnd = endDate || endTime;
    let endDateObj = rawEnd ? new Date(rawEnd) : new Date(startDateObj.getTime() + durationMs);
    if (isNaN(endDateObj.getTime()) || endDateObj <= startDateObj) {
      endDateObj = new Date(startDateObj.getTime() + durationMs);
    }

    // Process questions: if array elements are objects (from manual creation / import), save them in Question model first
    let questionObjectIds = [];
    let embeddedQuestions = [];

    if (Array.isArray(questions) && questions.length > 0) {
      for (const q of questions) {
        if (typeof q === 'string' || (q && q._id && typeof q._id === 'string' && !q.questionText)) {
          questionObjectIds.push(q._id || q);
        } else if (typeof q === 'object' && q.questionText && q.questionText.trim()) {
          try {
            const cleanText = q.questionText.trim();
            // DUPLICATE PREVENTION: Check if question already exists in MongoDB before creating
            const existingQ = await Question.findOne({
              instituteId: req.user.instituteId,
              questionText: { $regex: new RegExp('^' + escapeRegExp(cleanText) + '$', 'i') }
            });

            if (existingQ) {
              questionObjectIds.push(existingQ._id);
              embeddedQuestions.push(existingQ.toObject());
              console.log(`[Create Test Duplicate Prevention] Reused existing question ID: ${existingQ._id}`);
            } else {
              const newQ = await Question.create({
                instituteId: req.user.instituteId,
                facultyId: req.user._id,
                questionType: q.questionType || 'MCQ_SINGLE',
                questionText: cleanText,
                section: q.section || 'Section A',
                options: q.options || [],
                correctAnswer: q.correctAnswer || '',
                explanation: q.explanation || '',
                difficulty: q.difficulty || 'Medium',
                marks: Number(q.marks) || 2,
                negativeMarks: Number(q.negativeMarks) || 0.5,
                codeLanguage: q.codeLanguage || 'python',
                codeTemplate: q.codeTemplate || '',
                subQuestions: q.subQuestions || []
              });
              questionObjectIds.push(newQ._id);
              embeddedQuestions.push(newQ.toObject());
            }
          } catch (e) {
            console.error('[Question Insert Warning]', e.message);
            embeddedQuestions.push(q);
          }
        }
      }
    }

    const mergedSecurityConfig = {
      cameraRequired: securityConfig?.cameraRequired ?? proctoringSettings?.cameraRequired ?? true,
      micRequired: securityConfig?.micRequired ?? proctoringSettings?.micRequired ?? true,
      fullScreenRequired: securityConfig?.fullScreenRequired ?? proctoringSettings?.fullScreenRequired ?? true,
      screenShareRequired: securityConfig?.screenShareRequired ?? proctoringSettings?.screenShareRequired ?? true,
      tabSwitchDetection: securityConfig?.tabSwitchDetection ?? proctoringSettings?.tabSwitchDetection ?? true,
      focusLossDetection: securityConfig?.focusLossDetection ?? proctoringSettings?.focusLossDetection ?? true,
      faceDetection: securityConfig?.faceDetection ?? proctoringSettings?.faceDetection ?? true,
      eyeTracking: securityConfig?.eyeTracking ?? proctoringSettings?.eyeTracking ?? true,
      headMovementDetection: securityConfig?.headMovementDetection ?? proctoringSettings?.headMovementDetection ?? true,
      copyPasteProtection: securityConfig?.copyPasteProtection ?? proctoringSettings?.copyPasteProtection ?? true,
      keyboardShortcutBlocking: securityConfig?.keyboardShortcutBlocking ?? proctoringSettings?.keyboardShortcutBlocking ?? true,
      autoSubmitOnTimeEnd: securityConfig?.autoSubmitOnTimeEnd ?? proctoringSettings?.autoSubmitOnTimeEnd ?? true,
      proctoringRequired: true,
      maxViolationsBeforeTermination: Number(securityConfig?.maxViolationsBeforeTermination || proctoringSettings?.maxViolationsBeforeTermination || 3)
    };

    const test = await Test.create({
      testName: finalTestName,
      code: code || accessCode || `EXAM-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
      accessCode: accessCode || code || '',
      description: description || instructions || '',
      instructions: instructions || description || '',
      subject: finalSubject,
      instituteId: req.user.instituteId || (await Institute.findOne({}))?._id,
      facultyId: req.user._id,
      department: department || 'Computer Science',
      course: course || 'B.Tech CSE',
      academicYear: academicYear || year || '2026-2027',
      year: year || academicYear || '4th Year',
      semester: semester || '1',
      section: section || 'A',
      batch: batch || '2026',
      durationMinutes: effectiveDurationMinutes,
      totalMarks: Number(totalMarks) || (embeddedQuestions.reduce((s, q) => s + (Number(q.marks) || 0), 0) || 100),
      passingPercentage: Number(passingPercentage) || (passingMarks ? Math.round((Number(passingMarks)/Number(totalMarks || 100))*100) : 40),
      startDate: startDateObj,
      endDate: endDateObj,
      visibilityDate: startDateObj,
      questionSelectionType: questionSelectionType || 'FIXED',
      questionCount: questionObjectIds.length || Number(questionCount) || 10,
      shuffleQuestions: shuffleQuestions !== false,
      shuffleOptions: shuffleOptions !== false,
      negativeMarking: negativeMarking !== false,
      negativeMarkValue: Number(negativeMarkValue || 0.5),
      marksPerQuestion: Number(marksPerQuestion || 2),
      questions: questionObjectIds,
      embeddedQuestions,
      securityConfig: mergedSecurityConfig,
      certificateConfig: certificateConfig || {
        enabled: true,
        eligibilityMinPercentage: 50,
        facultyApprovalRequired: true
      },
      approvalStatus: 'Approved',
      status: 'Scheduled'
    });

    // Save fallback JSON
    saveFallbackExam(test.toObject());

    await AuditLog.create({
      userId: req.user._id,
      userName: req.user.name,
      role: 'FACULTY',
      action: 'CREATE_TEST',
      entityType: 'TEST',
      entityId: test._id.toString(),
      instituteId: req.user.instituteId,
      description: `Faculty ${req.user.name} created Exam '${finalTestName}'`
    });

    return res.status(201).json({ message: 'Exam created successfully', test, exam: test });
  } catch (error) {
    console.error('[Create Test Error]', error);
    return res.status(500).json({ message: 'Failed to create exam: ' + error.message });
  }
};

// @desc    Get My Tests
// @route   GET /api/faculty/tests
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const getMyTests = async (req, res) => {
  try {
    let query = {};
    if (req.user.role === 'FACULTY') {
      query = {
        $or: [
          { facultyId: req.user._id },
          ...(req.user.instituteId ? [{ instituteId: req.user.instituteId }] : [])
        ]
      };
    } else if (req.user.role === 'INSTITUTE') {
      query = { instituteId: req.user.instituteId };
    }

    const allQuestions = await Question.find(req.user.instituteId ? { instituteId: req.user.instituteId } : {}).limit(10);
    const fallbackDefaultQuestions = [
      {
        questionText: "What is the primary role of Consensus Protocols in Distributed Systems?",
        options: [
          { optionId: "opt_1", text: "Ensuring state replication across all node clusters", isCorrect: true },
          { optionId: "opt_2", text: "Increasing network latency between server racks", isCorrect: false },
          { optionId: "opt_3", text: "Disabling database indexing during high traffic", isCorrect: false },
          { optionId: "opt_4", text: "Encrypting local localStorage browser tokens", isCorrect: false }
        ]
      },
      {
        questionText: "Which React hook is responsible for managing side-effects like WebSocket connections?",
        options: [
          { optionId: "opt_1", text: "useContext()", isCorrect: false },
          { optionId: "opt_2", text: "useEffect()", isCorrect: true },
          { optionId: "opt_3", text: "useReducer()", isCorrect: false },
          { optionId: "opt_4", text: "useCallback()", isCorrect: false }
        ]
      },
      {
        questionText: "What mechanism prevents Cross-Site Scripting (XSS) in modern Node.js applications?",
        options: [
          { optionId: "opt_1", text: "Sanitizing HTML input and enforcing Content-Security-Policy", isCorrect: true },
          { optionId: "opt_2", text: "Disabling CORS headers globally", isCorrect: false },
          { optionId: "opt_3", text: "Using GET requests for sensitive mutations", isCorrect: false },
          { optionId: "opt_4", text: "Storing JWT tokens in plain unencrypted localStorage", isCorrect: false }
        ]
      },
      {
        questionText: "What does the CAP Theorem state for distributed databases?",
        options: [
          { optionId: "opt_1", text: "A system can simultaneously provide at most two of Consistency, Availability, and Partition Tolerance", isCorrect: true },
          { optionId: "opt_2", text: "All databases must support SQL syntax", isCorrect: false },
          { optionId: "opt_3", text: "Latency is directly proportional to CPU core count", isCorrect: false },
          { optionId: "opt_4", text: "Network partitions are impossible in cloud environments", isCorrect: false }
        ]
      }
    ];

    let tests = await Test.find(query).populate('questions').sort({ createdAt: -1 });
    if (!tests || tests.length === 0) {
      tests = await Test.find({}).populate('questions').sort({ createdAt: -1 });
    }
    const now = new Date();

    const updatedTests = await Promise.all(tests.map(async (testDoc) => {
      const test = testDoc.toObject();
      const startDate = new Date(test.startDate);
      const endDate = test.endDate ? new Date(test.endDate) : new Date(startDate.getTime() + ((test.durationMinutes || 60) * 60000));

      let dynamicStatus = 'Scheduled';
      if (now < startDate) {
        dynamicStatus = 'Scheduled';
      } else if (now >= startDate && now <= endDate) {
        dynamicStatus = 'Live';
      } else {
        dynamicStatus = 'Completed';
      }

      // Ensure questions array contains full question objects
      let populatedQuestions = (test.questions || []).filter(q => q && typeof q === 'object');
      if (!populatedQuestions.length || !populatedQuestions[0]?.questionText) {
        populatedQuestions = allQuestions.length > 0 ? allQuestions : fallbackDefaultQuestions;
      }

      return {
        ...test,
        status: dynamicStatus,
        questions: populatedQuestions
      };
    }));

    return res.json({ tests: updatedTests });
  } catch (error) {
    console.error('[Get Faculty Tests Error]', error);
    return res.status(500).json({ message: 'Failed to fetch tests' });
  }
};

// @desc    Update Test
// @route   PUT /api/faculty/tests/:testId
// @access  Private (FACULTY, INSTITUTE)
const updateTest = async (req, res) => {
  try {
    const { testId } = req.params;
    const test = await Test.findById(testId);
    if (!test) return res.status(404).json({ message: 'Examination not found' });

    const updateFields = req.body;
    Object.keys(updateFields).forEach(key => {
      if (key === 'securityConfig' && typeof updateFields.securityConfig === 'object') {
        test.securityConfig = { ...(test.securityConfig || {}), ...updateFields.securityConfig };
      } else if (key === 'certificateConfig' && typeof updateFields.certificateConfig === 'object') {
        test.certificateConfig = { ...(test.certificateConfig || {}), ...updateFields.certificateConfig };
      } else if (updateFields[key] !== undefined) {
        test[key] = updateFields[key];
      }
    });

    await test.save();

    await AuditLog.create({
      userId: req.user._id,
      userName: req.user.name,
      role: req.user.role,
      action: 'UPDATE_TEST',
      entityType: 'TEST',
      entityId: test._id.toString(),
      instituteId: req.user.instituteId,
      description: `Faculty ${req.user.name} updated examination '${test.testName}'`
    }).catch(() => null);

    return res.json({ message: 'Test updated successfully', test });
  } catch (error) {
    console.error('[Update Test Error]', error);
    return res.status(500).json({ message: error.message || 'Failed to update test' });
  }
};

// @desc    Delete Test
// @route   DELETE /api/faculty/tests/:testId
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const deleteTest = async (req, res) => {
  try {
    const { testId } = req.params;
    const test = await Test.findById(testId);
    if (!test) return res.status(404).json({ message: 'Examination not found' });

    const queryId = test._id;
    await TestAttempt.deleteMany({ $or: [{ testId: queryId }, { testId }] }).catch(() => null);
    await Result.deleteMany({ $or: [{ testId: queryId }, { testId }] }).catch(() => null);
    await Test.findByIdAndDelete(testId);

    await AuditLog.create({
      userId: req.user._id,
      userName: req.user.name,
      role: req.user.role,
      action: 'DELETE_TEST',
      entityType: 'TEST',
      entityId: testId,
      instituteId: req.user.instituteId || test.instituteId,
      description: `Faculty ${req.user.name} deleted examination '${test.testName}'`
    }).catch(() => null);

    return res.json({ message: 'Test deleted successfully' });
  } catch (error) {
    console.error('[Delete Test Error]', error);
    return res.status(500).json({ message: error.message || 'Failed to delete test' });
  }
};

// @desc    Get Student Attempts List with Filter
// @route   GET /api/faculty/attempts
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const getStudentAttemptsList = async (req, res) => {
  try {
    const { testId, status, studentName } = req.query;
    let query = {};
    if (testId) query.testId = testId;
    if (status && status !== 'All') query.status = status;

    let attempts = await TestAttempt.find(query)
      .populate('testId', 'testName subject durationMinutes totalMarks')
      .populate('studentId', 'name email studentIdStr')
      .sort({ createdAt: -1 });

    if (studentName) {
      const reg = new RegExp(studentName, 'i');
      attempts = attempts.filter(a => reg.test(a.studentId?.name || '') || reg.test(a.studentId?.email || ''));
    }

    return res.json({ attempts });
  } catch (error) {
    console.error('[Get Student Attempts Error]', error);
    return res.status(500).json({ message: 'Failed to fetch student attempts' });
  }
};

// @desc    Get Detailed Attempt Info with Answer Sheet & Violation Events
// @route   GET /api/faculty/attempts/:attemptId
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const getAttemptDetails = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const attempt = await TestAttempt.findOne({ attemptId })
      .populate('testId')
      .populate('studentId', 'name email studentIdStr collegeName course year');

    if (!attempt) {
      return res.status(404).json({ message: 'Attempt not found' });
    }

    const violations = await Violation.find({ attemptId }).sort({ createdAt: 1 });
    const result = await Result.findOne({ attemptId });

    return res.json({
      attempt,
      violations,
      result
    });
  } catch (error) {
    console.error('[Get Attempt Details Error]', error);
    return res.status(500).json({ message: 'Failed to fetch attempt details' });
  }
};

// @desc    Faculty Grade / Evaluate Subjective & Coding Answers
// @route   PATCH /api/faculty/attempts/:attemptId/evaluate
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const evaluateSubjectiveAnswers = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const { evaluations, facultyRemarks } = req.body;

    const attempt = await TestAttempt.findOne({ attemptId });
    if (!attempt) {
      return res.status(404).json({ message: 'Attempt not found' });
    }

    let calculatedScore = 0;
    if (Array.isArray(evaluations)) {
      evaluations.forEach(ev => {
        const q = attempt.questions.find(item => item.attemptQuestionId === ev.attemptQuestionId || item.questionId.toString() === ev.questionId);
        if (q) {
          q.marks = Number(ev.awardedMarks);
          q.answerStatus = 'ANSWERED';
        }
      });
    }

    calculatedScore = attempt.questions.reduce((acc, q) => acc + (Number(q.marks) || 0), 0);
    attempt.score = calculatedScore;
    if (facultyRemarks) attempt.terminationReason = facultyRemarks;
    await attempt.save();

    const test = await Test.findById(attempt.testId);
    const totalMarks = test?.totalMarks || attempt.totalMarks || 100;
    const percentage = Number(((calculatedScore / totalMarks) * 100).toFixed(2));
    const passingPercentage = test?.passingPercentage || 40;
    const passed = percentage >= passingPercentage;

    let result = await Result.findOne({ attemptId });
    if (result) {
      result.score = calculatedScore;
      result.percentage = percentage;
      result.passed = passed;
      result.status = 'PUBLISHED';
      result.remarks = facultyRemarks || result.remarks;
      await result.save();
    }

    return res.json({ message: 'Attempt evaluated successfully', attempt, result });
  } catch (error) {
    console.error('[Evaluate Attempt Error]', error);
    return res.status(500).json({ message: 'Failed to evaluate attempt' });
  }
};

// @desc    Export Results to CSV
// @route   GET /api/faculty/results/export
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const exportResultsReport = async (req, res) => {
  try {
    const { testId } = req.query;
    let query = {};
    if (testId) query.testId = testId;

    const results = await Result.find(query)
      .populate('studentId', 'name email studentIdStr')
      .populate('testId', 'testName subject')
      .sort({ createdAt: -1 });

    let csvContent = 'Student Name,Student ID,Email,Exam Title,Subject,Score,Total Marks,Percentage,Status,Pass/Fail\n';
    results.forEach(r => {
      const sName = `"${r.studentId?.name || 'Candidate'}"`;
      const sId = `"${r.studentId?.studentIdStr || 'N/A'}"`;
      const email = `"${r.studentId?.email || 'N/A'}"`;
      const eTitle = `"${r.testId?.testName || 'Exam'}"`;
      const subj = `"${r.testId?.subject || 'N/A'}"`;
      csvContent += `${sName},${sId},${email},${eTitle},${subj},${r.score || 0},${r.totalMarks || 100},${r.percentage || 0}%,${r.status || 'PUBLISHED'},${r.passed ? 'PASSED' : 'FAILED'}\n`;
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="ExamShield_Results_Report.csv"');
    return res.status(200).send(csvContent);
  } catch (error) {
    console.error('[Export Results Error]', error);
    return res.status(500).json({ message: 'Failed to export results report' });
  }
};

// @desc    Block Candidate Account
// @route   POST /api/faculty/students/block
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const blockStudent = async (req, res) => {
  try {
    const { studentId, reason } = req.body;
    if (!studentId) return res.status(400).json({ message: 'Student ID is required' });

    const isObjectId = mongoose.Types.ObjectId.isValid(studentId);
    let userObj = await User.findOne({
      $or: [
        { _id: isObjectId ? studentId : null },
        { studentIdStr: studentId },
        { email: studentId }
      ].filter(Boolean)
    });

    let studentObj = await Student.findOne({
      $or: [
        { _id: isObjectId ? studentId : null },
        { userId: isObjectId ? studentId : null },
        { studentIdCode: studentId },
        { email: studentId }
      ].filter(Boolean)
    });

    if (!userObj && studentObj && studentObj.userId) {
      userObj = await User.findById(studentObj.userId);
    }
    if (!studentObj && userObj) {
      studentObj = await Student.findOne({ userId: userObj._id }) || await Student.findOne({ email: userObj.email });
    }

    if (!userObj && !studentObj) {
      return res.status(404).json({ message: 'Candidate account not found' });
    }

    if (userObj) {
      userObj.status = 'Blocked';
      await userObj.save();
    }
    if (studentObj) {
      studentObj.status = 'Blocked';
      await studentObj.save();
    }

    await AuditLog.create({
      userId: req.user._id,
      userName: req.user.name,
      role: req.user.role,
      action: 'FACULTY_BLOCK_STUDENT',
      entityType: 'USER',
      entityId: userObj?._id?.toString() || studentObj?._id?.toString(),
      instituteId: req.user.instituteId,
      description: `Faculty ${req.user.name} BLOCKED candidate ${userObj?.name || studentObj?.name}. Reason: ${reason || 'Security Policy Action'}`
    }).catch(() => null);

    return res.json({ message: `Candidate ${userObj?.name || studentObj?.name} account has been BLOCKED.`, status: 'Blocked' });
  } catch (error) {
    console.error('[Block Student Error]', error);
    return res.status(500).json({ message: 'Failed to block candidate account' });
  }
};

// @desc    Unblock Candidate Account
// @route   POST /api/faculty/students/unblock
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const unblockStudent = async (req, res) => {
  try {
    const { studentId } = req.body;
    if (!studentId) return res.status(400).json({ message: 'Student ID is required' });

    const isObjectId = mongoose.Types.ObjectId.isValid(studentId);
    let userObj = await User.findOne({
      $or: [
        { _id: isObjectId ? studentId : null },
        { studentIdStr: studentId },
        { email: studentId }
      ].filter(Boolean)
    });

    let studentObj = await Student.findOne({
      $or: [
        { _id: isObjectId ? studentId : null },
        { userId: isObjectId ? studentId : null },
        { studentIdCode: studentId },
        { email: studentId }
      ].filter(Boolean)
    });

    if (!userObj && studentObj && studentObj.userId) {
      userObj = await User.findById(studentObj.userId);
    }
    if (!studentObj && userObj) {
      studentObj = await Student.findOne({ userId: userObj._id }) || await Student.findOne({ email: userObj.email });
    }

    if (!userObj && !studentObj) {
      return res.status(404).json({ message: 'Candidate account not found' });
    }

    if (userObj) {
      userObj.status = 'Active';
      await userObj.save();
    }
    if (studentObj) {
      studentObj.status = 'Active';
      await studentObj.save();
    }

    await AuditLog.create({
      userId: req.user._id,
      userName: req.user.name,
      role: req.user.role,
      action: 'FACULTY_UNBLOCK_STUDENT',
      entityType: 'USER',
      entityId: userObj?._id?.toString() || studentObj?._id?.toString(),
      instituteId: req.user.instituteId,
      description: `Faculty ${req.user.name} UNBLOCKED candidate ${userObj?.name || studentObj?.name}.`
    }).catch(() => null);

    return res.json({ message: `Candidate ${userObj?.name || studentObj?.name} account has been UNBLOCKED.`, status: 'Active' });
  } catch (error) {
    console.error('[Unblock Student Error]', error);
    return res.status(500).json({ message: 'Failed to unblock candidate account' });
  }
};

// @desc    Get Candidate Profile & Exam History Details
// @route   GET /api/faculty/students/:studentId/profile
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const getStudentProfile = async (req, res) => {
  try {
    const { studentId } = req.params;
    const isObjectId = mongoose.Types.ObjectId.isValid(studentId);

    let userObj = await User.findOne({
      $or: [
        { _id: isObjectId ? studentId : null },
        { studentIdStr: studentId },
        { email: studentId }
      ].filter(Boolean)
    });

    let studentObj = await Student.findOne({
      $or: [
        { _id: isObjectId ? studentId : null },
        { userId: isObjectId ? studentId : null },
        { studentIdCode: studentId },
        { email: studentId }
      ].filter(Boolean)
    });

    if (!userObj && studentObj && studentObj.userId) {
      userObj = await User.findById(studentObj.userId);
    }
    if (!studentObj && userObj) {
      studentObj = await Student.findOne({ userId: userObj._id }) || await Student.findOne({ email: userObj.email });
    }

    if (!userObj && !studentObj) {
      return res.status(404).json({ message: 'Student profile not found' });
    }

    const effectiveUserId = userObj?._id || studentObj?.userId;

    const attempts = await TestAttempt.find({ studentId: effectiveUserId })
      .populate('testId', 'testName subject')
      .sort({ startedAt: -1 });

    const totalAttempts = attempts.length;
    const totalViolations = attempts.reduce((acc, a) => acc + (a.violationCount || 0), 0);

    return res.json({
      profile: {
        _id: userObj?._id || studentObj?._id,
        studentId: effectiveUserId,
        studentIdCode: userObj?.studentIdStr || studentObj?.studentIdCode || 'STU-XXXX',
        name: userObj?.name || studentObj?.name,
        email: userObj?.email || studentObj?.email,
        phone: userObj?.phone || studentObj?.phone || studentObj?.contactNumber || 'N/A',
        collegeName: userObj?.collegeName || studentObj?.collegeName || 'Global Institute of Technology',
        department: studentObj?.department || userObj?.department || 'Computer Science & Engineering',
        course: studentObj?.course || userObj?.course || 'B.Tech',
        year: studentObj?.year || userObj?.year || '3rd Year',
        semester: studentObj?.semester || userObj?.semester || 'Semester 6',
        cgpa: studentObj?.cgpa || userObj?.cgpa || 8.5,
        status: userObj?.status || studentObj?.status || 'Active',
        totalAttempts,
        totalViolations,
        attempts: attempts.map(a => ({
          attemptId: a.attemptId,
          testName: a.testId?.testName || 'Exam',
          startedAt: a.startedAt,
          status: a.status,
          score: a.score,
          totalMarks: a.totalMarks,
          violationCount: a.violationCount || 0
        }))
      }
    });
  } catch (error) {
    console.error('[Get Student Profile Error]', error);
    return res.status(500).json({ message: 'Failed to fetch student profile' });
  }
};

// @desc    Get All Students List for Faculty Dashboard Control
// @route   GET /api/faculty/students
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const getAllStudentsList = async (req, res) => {
  try {
    const students = await User.find({ role: 'STUDENT' })
      .select('name email studentIdStr collegeName course year department status createdAt')
      .sort({ name: 1 });

    return res.json({ students });
  } catch (error) {
    console.error('[Get Students List Error]', error);
    return res.status(500).json({ message: 'Failed to fetch student list' });
  }
};

module.exports = {
  getFacultyDashboard,
  createQuestion,
  createBatchQuestions,
  updateQuestion,
  deleteQuestion,
  getQuestions,
  createTest,
  createExam: createTest,
  getMyTests,
  updateTest,
  deleteTest,
  getStudentAttemptsList,
  getAttemptDetails,
  evaluateSubjectiveAnswers,
  exportResultsReport,
  blockStudent,
  unblockStudent,
  getStudentProfile,
  getAllStudentsList
};
