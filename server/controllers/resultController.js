const Result = require('../models/Result');
const Test = require('../models/Test');
const Certificate = require('../models/Certificate');
const AuditLog = require('../models/AuditLog');

// @desc    Get Student Personal Results (Sanitized based on RESULT_PUBLISHED status)
// @route   GET /api/student/results
// @access  Private (STUDENT)
const getStudentResults = async (req, res) => {
  try {
    const rawResults = await Result.find({ studentId: req.user._id })
      .populate('testId', 'testName subject totalMarks passingPercentage durationMinutes')
      .sort({ createdAt: -1 });

    const results = rawResults.map(resObj => {
      const isPublished = resObj.status === 'RESULT_PUBLISHED' || resObj.published === true;
      if (isPublished) {
        return {
          _id: resObj._id,
          attemptId: resObj.attemptId,
          testId: resObj.testId,
          testName: resObj.testName || resObj.testId?.testName,
          status: 'RESULT_PUBLISHED',
          published: true,
          publishedAt: resObj.publishedAt,
          publishedBy: resObj.publishedBy,
          totalQuestions: resObj.totalQuestions,
          attemptedQuestions: resObj.attemptedQuestions,
          correctAnswers: resObj.correctAnswers,
          incorrectAnswers: resObj.incorrectAnswers,
          unansweredQuestions: resObj.unansweredQuestions,
          totalMarks: resObj.totalMarks,
          marksObtained: resObj.marksObtained,
          score: resObj.score,
          percentage: resObj.percentage,
          grade: resObj.grade,
          passed: resObj.passed,
          facultyReviewNote: resObj.facultyReviewNote,
          answerDetails: resObj.answerDetails,
          createdAt: resObj.createdAt
        };
      }

      // Security: Hide scores/answers until published by faculty
      return {
        _id: resObj._id,
        attemptId: resObj.attemptId,
        testId: resObj.testId,
        testName: resObj.testName || resObj.testId?.testName,
        status: 'RESULT_PENDING_REVIEW',
        published: false,
        createdAt: resObj.createdAt,
        message: 'Your test has been submitted successfully. Your result will be available after faculty review and publication.'
      };
    });

    return res.json({ results });
  } catch (error) {
    console.error('[Get Student Results Error]', error);
    return res.status(500).json({ message: 'Failed to fetch student results' });
  }
};

// @desc    Get All Results for Faculty/Institute (including RESULT_PENDING_REVIEW)
// @route   GET /api/results
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const getAllResults = async (req, res) => {
  try {
    let query = {};
    if (req.user.role !== 'ADMIN') {
      query.instituteId = req.user.instituteId;
    }

    const results = await Result.find(query)
      .populate('studentId', 'name email studentIdStr department course')
      .populate('testId', 'testName subject totalMarks durationMinutes')
      .sort({ createdAt: -1 });

    return res.json({ results });
  } catch (error) {
    console.error('[Get All Results Error]', error);
    return res.status(500).json({ message: 'Failed to fetch results' });
  }
};

// @desc    Get Single Result Details (Answers & Proctoring Evaluation) for Faculty Review
// @route   GET /api/results/:resultId
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const getResultDetails = async (req, res) => {
  try {
    const result = await Result.findById(req.params.resultId)
      .populate('studentId', 'name email studentIdStr department course rollNumber')
      .populate('testId', 'testName subject totalMarks passingPercentage durationMinutes');

    if (!result) return res.status(404).json({ message: 'Result not found' });

    return res.json({ result });
  } catch (error) {
    console.error('[Get Result Details Error]', error);
    return res.status(500).json({ message: 'Failed to fetch result details' });
  }
};

// @desc    Publish Result (Faculty Review & Release to Student)
// @route   POST /api/results/:resultId/publish
// @access  Private (FACULTY, INSTITUTE, ADMIN)
const publishResult = async (req, res) => {
  try {
    const { facultyReviewNote, updatedAnswers } = req.body;

    const result = await Result.findById(req.params.resultId);
    if (!result) return res.status(404).json({ message: 'Result not found' });

    // Optional override of individual question marks by faculty
    if (Array.isArray(updatedAnswers) && updatedAnswers.length > 0) {
      let newMarksObtained = 0;
      let correctAnswers = 0;
      let incorrectAnswers = 0;
      let unansweredQuestions = 0;

      result.answerDetails = result.answerDetails.map((ans, idx) => {
        const override = updatedAnswers.find(u => u._id?.toString() === ans._id?.toString() || u.index === idx);
        if (override) {
          ans.marksObtained = Number(override.marksObtained ?? override.marksAwarded);
          ans.answerStatus = override.answerStatus || (ans.marksObtained > 0 ? 'CORRECT' : 'INCORRECT');
        }
        if (ans.answerStatus === 'CORRECT') correctAnswers++;
        else if (ans.answerStatus === 'UNANSWERED' || ans.studentAnswer === '(Not Answered)') unansweredQuestions++;
        else incorrectAnswers++;

        newMarksObtained += ans.marksObtained;
        return ans;
      });

      result.marksObtained = Math.max(0, Number(newMarksObtained.toFixed(2)));
      result.score = result.marksObtained;
      result.correctAnswers = correctAnswers;
      result.incorrectAnswers = incorrectAnswers;
      result.unansweredQuestions = unansweredQuestions;
      result.percentage = Number(((result.marksObtained / result.totalMarks) * 100).toFixed(2));
      
      const test = await Test.findById(result.testId);
      const passingPct = test?.passingPercentage || 40;
      result.passed = result.percentage >= passingPct;

      if (result.percentage >= 90) result.grade = 'A+';
      else if (result.percentage >= 80) result.grade = 'A';
      else if (result.percentage >= 70) result.grade = 'B';
      else if (result.percentage >= 60) result.grade = 'C';
      else if (result.percentage >= 50) result.grade = 'D';
      else result.grade = 'F';
    }

    const now = new Date();
    result.status = 'RESULT_PUBLISHED';
    result.published = true;
    result.publishedAt = now;
    result.publishedTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    result.publishedBy = req.user.name || 'Faculty Proctor';
    result.publishedById = req.user._id;
    if (facultyReviewNote) result.facultyReviewNote = facultyReviewNote;

    await result.save();

    // Generate Digital Certificate if candidate meets test eligibility criteria
    const testObj = await Test.findById(result.testId);
    const certConfig = testObj?.certificateConfig || { enabled: true, eligibilityMinPercentage: 50 };

    if (certConfig.enabled !== false) {
      const minPercentage = certConfig.eligibilityMinPercentage || testObj?.passingPercentage || 40;
      if (result.percentage >= minPercentage) {
        const existingCert = await Certificate.findOne({ studentId: result.studentId, testId: result.testId });
        if (!existingCert) {
          const verificationId = `CERT-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
          await Certificate.create({
            verificationId,
            studentId: result.studentId,
            testId: result.testId,
            instituteId: result.instituteId,
            studentName: result.studentName,
            testTitle: testObj?.testName || result.testName || 'Examination',
            instituteName: 'Global Institute of Technology',
            percentage: result.percentage,
            issueDate: new Date(),
            status: 'Pending'
          }).catch(err => console.error('[Certificate Creation Error]', err.message));
          console.log(`[Certificate Queued for Faculty Approval] Created pending certificate ${verificationId} for candidate ${result.studentName}`);
        }
      }
    }

    await AuditLog.create({
      userId: req.user._id,
      userName: req.user.name,
      role: req.user.role,
      action: 'PUBLISH_RESULT',
      entityType: 'RESULT',
      entityId: result._id.toString(),
      instituteId: result.instituteId,
      description: `Faculty ${req.user.name} published result for attempt ${result.attemptId}. Status: RESULT_PUBLISHED. Marks: ${result.marksObtained}/${result.totalMarks}`
    }).catch(() => null);

    console.log(`[Result Published] Attempt ${result.attemptId} published by ${req.user.name}`);
    return res.json({ message: 'Result published successfully! The student can now view their scorecard.', result });
  } catch (error) {
    console.error('[Publish Result Error]', error);
    return res.status(500).json({ message: 'Failed to publish result' });
  }
};

module.exports = {
  getStudentResults,
  getAllResults,
  getResultDetails,
  publishResult
};
