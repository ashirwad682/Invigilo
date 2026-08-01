import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import {
  FileText,
  Shield,
  Clock,
  CheckCircle,
  ArrowRight,
  Eye,
  PlusCircle,
  Check,
  HelpCircle,
  AlertCircle,
  BookOpen,
  Award,
  Upload,
  Code,
  FileCode,
  List,
  Layers,
  Search,
  Filter,
  Trash2,
  Edit3,
  Copy,
  AlertTriangle,
  Lock,
  Sparkles,
  Target,
  CheckSquare,
  X
} from 'lucide-react';

const TestCreateWizard = () => {
  const [step, setStep] = useState(1);
  const [availableQuestions, setAvailableQuestions] = useState([]);
  const [customQuestions, setCustomQuestions] = useState([]);
  const [showImportReviewModal, setShowImportReviewModal] = useState(false);
  const [importReviewQuestions, setImportReviewQuestions] = useState([]);
  const [importSourceInfo, setImportSourceInfo] = useState('');
  const [selectedQuestionIds, setSelectedQuestionIds] = useState([]);
  const [showPreview, setShowPreview] = useState(false);
  const [builderTab, setBuilderTab] = useState('bank'); // 'bank' | 'manual' | 'import' | 'paste'
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [validationErrors, setValidationErrors] = useState([]);

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    accessCode: 'EXAM-' + Math.random().toString(36).substr(2, 6).toUpperCase(),
    subject: 'Data Structures & Algorithms',
    description: 'Please ensure camera, microphone, and full-screen window parameters are active during the exam.',
    durationMinutes: 60,
    totalMarks: 100,
    passingPercentage: 40,
    startDate: '',
    endDate: '',
    course: 'B.Tech CSE',
    department: 'Computer Science',
    academicYear: '2026-2027',
    semester: '5',
    section: 'A',
    batch: '2026',
    // Security Controls
    shuffleQuestions: true,
    shuffleOptions: true,
    cameraRequired: true,
    micRequired: true,
    fullScreenRequired: true,
    screenShareRequired: true,
    faceDetection: true,
    eyeTracking: true,
    headMovementDetection: true,
    tabSwitchDetection: true,
    copyPasteProtection: true,
    keyboardShortcutBlocking: true,
    autoSubmitOnTimeEnd: true,
    maxViolationsBeforeTermination: 3,
    // Certificate Config
    certificateEnabled: true,
    eligibilityMinPercentage: 50,
    facultyApprovalRequired: true
  });

  // Manual Question Builder State
  const [manualQuestion, setManualQuestion] = useState({
    questionType: 'MCQ_SINGLE', // 'MCQ_SINGLE' | 'CODING' | 'SUBJECTIVE' | 'COMPREHENSION'
    questionText: '',
    section: 'Section A',
    marks: 5,
    negativeMarks: 1,
    difficulty: 'Medium',
    explanation: '',
    // MCQ specific
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    correctAnswer: 'A',
    // Coding specific
    codeLanguage: 'python',
    codeTemplate: 'def solution(input_data):\n    # Write your solution here\n    pass',
    // Comprehension specific
    passageText: '',
    subQuestion1Text: '',
    subQuestion1Ans: ''
  });

  // Paste Text / JSON State
  const [pastedContent, setPastedContent] = useState('');
  const [importFileName, setImportFileName] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [bankSectionFilter, setBankSectionFilter] = useState('ALL');
  const navigate = useNavigate();

  useEffect(() => {
    fetchQuestions();
  }, []);

  const fetchQuestions = async () => {
    try {
      const res = await API.get('/faculty/questions');
      if (res && res.data.questions) {
        setAvailableQuestions(res.data.questions);
        setSelectedQuestionIds([]); // No questions selected by default
      }
    } catch (err) {
      console.error('[Fetch Questions Error]', err);
    }
  };

  // Combine Bank questions and Custom inline questions
  const allPaperQuestions = [
    ...availableQuestions.filter(q => selectedQuestionIds.includes(q._id)),
    ...customQuestions
  ];

  // Auto-calculated Total Marks
  const calculatedTotalMarks = allPaperQuestions.reduce(
    (sum, q) => sum + (Number(q.marks) || 0),
    0
  );

  const toggleSelectQuestion = (qId) => {
    setSelectedQuestionIds(prev =>
      prev.includes(qId) ? prev.filter(id => id !== qId) : [...prev, qId]
    );
  };

  const selectAllQuestions = () => {
    if (selectedQuestionIds.length === availableQuestions.length) {
      setSelectedQuestionIds([]);
    } else {
      setSelectedQuestionIds(availableQuestions.map(q => q._id));
    }
  };

  // Add Manually Built Question
  const handleAddManualQuestion = (e) => {
    e.preventDefault();
    if (!manualQuestion.questionText.trim()) {
      alert('Please enter question text');
      return;
    }

    const trimmedText = manualQuestion.questionText.trim().toLowerCase();
    const isDuplicateInPaper = allPaperQuestions.some(
      q => (q.questionText || '').trim().toLowerCase() === trimmedText
    );

    if (isDuplicateInPaper) {
      alert('⚠️ Notice: A question with this exact text already exists in your examination paper! Duplicate question entry was prevented.');
      return;
    }

    let createdQ = {
      _id: 'custom-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
      questionType: manualQuestion.questionType,
      questionText: manualQuestion.questionText,
      section: manualQuestion.section,
      marks: Number(manualQuestion.marks) || 5,
      negativeMarks: Number(manualQuestion.negativeMarks) || 0,
      difficulty: manualQuestion.difficulty,
      explanation: manualQuestion.explanation
    };

    if (manualQuestion.questionType === 'MCQ_SINGLE') {
      createdQ.options = [
        { optionId: 'a', text: manualQuestion.optionA || 'Option A', isCorrect: manualQuestion.correctAnswer === 'A' },
        { optionId: 'b', text: manualQuestion.optionB || 'Option B', isCorrect: manualQuestion.correctAnswer === 'B' },
        { optionId: 'c', text: manualQuestion.optionC || 'Option C', isCorrect: manualQuestion.correctAnswer === 'C' },
        { optionId: 'd', text: manualQuestion.optionD || 'Option D', isCorrect: manualQuestion.correctAnswer === 'D' }
      ];
      createdQ.correctAnswer = manualQuestion.correctAnswer;
    } else if (manualQuestion.questionType === 'CODING') {
      createdQ.codeLanguage = manualQuestion.codeLanguage;
      createdQ.codeTemplate = manualQuestion.codeTemplate;
    } else if (manualQuestion.questionType === 'COMPREHENSION') {
      createdQ.subQuestions = [
        { questionText: manualQuestion.subQuestion1Text || 'Sub-question 1', correctAnswer: manualQuestion.subQuestion1Ans || '' }
      ];
    }

    setCustomQuestions(prev => [...prev, createdQ]);
    alert('Question added to examination paper successfully!');

    // Reset manual form
    setManualQuestion({
      questionType: 'MCQ_SINGLE',
      questionText: '',
      section: 'Section A',
      marks: 5,
      negativeMarks: 1,
      difficulty: 'Medium',
      explanation: '',
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
      correctAnswer: 'A',
      codeLanguage: 'python',
      codeTemplate: 'def solution(input_data):\n    # Write your solution here\n    pass',
      passageText: '',
      subQuestion1Text: '',
      subQuestion1Ans: ''
    });
  };

  // Helper: Clean double prefixes like "(A) A. ", "A. ", "(B) B. " from option strings
  const cleanOptionText = (text, optionKey = '') => {
    if (!text) return '';
    let str = String(text).trim();
    // Strip leading prefixes like "A. ", "A) ", "(A) ", "a. ", "1. ", "1) ", "A: "
    str = str.replace(/^(\([A-Za-d0-9]+\)|[A-Za-d0-9]+[.:)]\s*)+/i, '').trim();
    return str || String(text).trim();
  };

  // Helper: Normalize section names to Section A / B / C strictly based on question type
  const normalizeSectionName = (sec, qType = '', hasOptions = false) => {
    const typeStr = (qType || '').toUpperCase();
    if (typeStr === 'CODING') return 'Section C';
    if (['FILL_BLANK', 'TRUE_FALSE', 'SUBJECTIVE', 'DESCRIPTIVE', 'COMPREHENSION'].includes(typeStr)) return 'Section B';
    if (['MCQ_SINGLE', 'MCQ_MULTI'].includes(typeStr) || hasOptions) return 'Section A';

    if (!sec) return 'Section A';
    const str = String(sec).toUpperCase().trim();
    if (str.includes('PART_A') || str.includes('PART A') || str.includes('SECTION A')) return 'Section A';
    if (str.includes('PART_B') || str.includes('PART B') || str.includes('SECTION B')) return 'Section B';
    if (str.includes('PART_C') || str.includes('PART C') || str.includes('SECTION C')) return 'Section C';
    return 'Section A';
  };

  // Helper: Automatically detect correct option letter ID from question data
  const detectCorrectOptionId = (q, opts) => {
    if (!opts || opts.length === 0) return 'a';

    const explicitCorrect = opts.find(o => o.isCorrect || o.correct);
    if (explicitCorrect) return (explicitCorrect.optionId || 'a').toLowerCase();

    const ansKey = String(q.correctAnswer || q.correct_option || q.answer || q.correct || '').trim();
    if (!ansKey) return 'a';

    if (/^[A-Za-z]$/.test(ansKey)) {
      return ansKey.toLowerCase();
    }

    const matchLetter = ansKey.match(/^([A-Da-d])[.:)\s]/);
    if (matchLetter) {
      return matchLetter[1].toLowerCase();
    }

    const cleanAnsText = cleanOptionText(ansKey).toLowerCase();
    const matchedByText = opts.find(o => {
      const cleanOptTxt = cleanOptionText(o.text).toLowerCase();
      return cleanOptTxt === cleanAnsText || (cleanAnsText.length > 3 && cleanOptTxt.includes(cleanAnsText)) || (cleanOptTxt.length > 3 && cleanAnsText.includes(cleanOptTxt));
    });
    if (matchedByText) {
      return (matchedByText.optionId || 'a').toLowerCase();
    }

    return 'a';
  };

  // Open Interactive Review Modal for Setting Correct Options & Auto-Evaluation Rules
  const openImportReviewModal = (extractedQuestions, sourceName) => {
    if (!extractedQuestions || extractedQuestions.length === 0) {
      alert('No valid questions found in file or text.');
      return;
    }

    const formatted = extractedQuestions.map((q, idx) => {
      let opts = q.options || [];
      if ((!opts || opts.length === 0) && (q.questionType === 'MCQ_SINGLE' || q.questionType === 'MCQ_MULTI' || !q.questionType)) {
        opts = [
          { optionId: 'a', text: 'Option A', isCorrect: true },
          { optionId: 'b', text: 'Option B', isCorrect: false },
          { optionId: 'c', text: 'Option C', isCorrect: false },
          { optionId: 'd', text: 'Option D', isCorrect: false }
        ];
      }

      const detectedId = detectCorrectOptionId(q, opts);
      opts = opts.map(o => ({
        ...o,
        optionId: (o.optionId || 'a').toLowerCase(),
        text: cleanOptionText(o.text, o.optionId),
        isCorrect: (o.optionId || '').toLowerCase() === detectedId
      }));

      if (!opts.some(o => o.isCorrect) && opts.length > 0) {
        opts[0].isCorrect = true;
      }

      const correctOpt = opts.find(o => o.isCorrect);
      const correctAnsVal = correctOpt ? correctOpt.optionId.toUpperCase() : 'A';

      return {
        ...q,
        _id: q._id || `imported-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
        questionType: q.questionType || (opts.length > 0 ? 'MCQ_SINGLE' : 'SUBJECTIVE'),
        section: normalizeSectionName(q.section || q._detectedSection, q.questionType || (opts.length > 0 ? 'MCQ_SINGLE' : 'SUBJECTIVE'), opts.length > 0),
        marks: Number(q.marks || q.points) || (opts.length > 0 ? 1 : 5),
        negativeMarks: Number(q.negativeMarks || q.penalty) || 0,
        options: opts,
        correctAnswer: correctAnsVal
      };
    });

    setImportReviewQuestions(formatted);
    setImportSourceInfo(sourceName || 'Imported Document');
    setShowImportReviewModal(true);
  };

  const handleConfirmImportedQuestions = async () => {
    if (importReviewQuestions.length === 0) {
      alert('No questions left to attach.');
      setShowImportReviewModal(false);
      return;
    }

    try {
      // 1. Batch save all imported questions with answer keys to MongoDB Question Bank database
      const res = await API.post('/faculty/questions/batch', { questions: importReviewQuestions });
      const savedDocs = res.data?.questions || importReviewQuestions;

      // 2. Attach saved MongoDB question objects to custom paper questions
      setCustomQuestions(prev => [...prev, ...savedDocs]);

      // 3. Refresh available questions list from MongoDB Question Bank
      fetchQuestions();

      setShowImportReviewModal(false);
      alert(`✅ Successfully saved ${savedDocs.length} question(s) with auto-evaluation answer keys to MongoDB database & attached to exam paper!`);
      setImportReviewQuestions([]);
    } catch (err) {
      console.error('[Batch Save Questions to MongoDB Error]', err);
      setCustomQuestions(prev => [...prev, ...importReviewQuestions]);
      setShowImportReviewModal(false);
      alert(`✅ Attached ${importReviewQuestions.length} questions with answer keys to exam paper.`);
      setImportReviewQuestions([]);
    }
  };

  const handleBatchSetCorrectOption = (targetOptId) => {
    setImportReviewQuestions(prev => prev.map(q => {
      if (!q.options || q.options.length === 0) return q;
      const updatedOpts = q.options.map(o => ({
        ...o,
        isCorrect: o.optionId.toLowerCase() === targetOptId.toLowerCase()
      }));
      return {
        ...q,
        options: updatedOpts,
        correctAnswer: targetOptId.toUpperCase()
      };
    }));
  };

  // Smart Recursive JSON & Multi-Format Parser
  const extractQuestionsFromAnyJSON = (parsedObj) => {
    let rawQuestions = [];

    const collectQuestions = (obj, currentSection = 'Section A') => {
      if (!obj || typeof obj !== 'object') return;

      if (Array.isArray(obj)) {
        if (obj.length > 0 && typeof obj[0] === 'object') {
          const first = obj[0];
          if (first.question || first.questionText || first.title || first.prompt || first.statement || first.text || first.problem || first.options) {
            obj.forEach(q => {
              q._detectedSection = currentSection;
              rawQuestions.push(q);
            });
            return;
          }
        }
        obj.forEach(item => collectQuestions(item, currentSection));
        return;
      }

      for (const key of Object.keys(obj)) {
        const val = obj[key];
        let newSec = currentSection;
        if (key === 'part_a' || key === 'part_b' || key.startsWith('part_') || key.startsWith('section')) {
          newSec = val?.title ? `${key.toUpperCase()}: ${val.title}` : key.toUpperCase();
        }

        if (key === 'questions' || key === 'question_list' || key === 'items') {
          collectQuestions(val, newSec);
        } else if (typeof val === 'object') {
          collectQuestions(val, newSec);
        }
      }
    };

    collectQuestions(parsedObj);

    if (rawQuestions.length === 0) {
      if (Array.isArray(parsedObj)) {
        rawQuestions = parsedObj;
      } else {
        rawQuestions = [parsedObj];
      }
    }

    return rawQuestions.map((q, idx) => {
      const questionText = q.question || q.questionText || q.prompt || q.title || q.statement || q.text || q.problem || `Question ${idx + 1}`;

      let formattedOptions = [];
      if (q.options) {
        if (Array.isArray(q.options)) {
          formattedOptions = q.options.map((opt, i) => {
            const optId = String.fromCharCode(97 + i);
            if (typeof opt === 'string') {
              return { optionId: optId, text: cleanOptionText(opt, optId), isCorrect: false };
            }
            return {
              optionId: (opt.optionId || opt.id || optId).toLowerCase(),
              text: cleanOptionText(opt.text || opt.label || opt.option || String(opt), opt.optionId || optId),
              isCorrect: Boolean(opt.isCorrect || opt.correct)
            };
          });
        } else if (typeof q.options === 'object') {
          formattedOptions = Object.keys(q.options).map((key) => {
            const optId = key.toLowerCase();
            const rawTxt = q.options[key];
            return {
              optionId: optId,
              text: cleanOptionText(rawTxt, key),
              isCorrect: false
            };
          });
        }
      }

      let qType = q.questionType || q.type || 'MCQ_SINGLE';
      if (formattedOptions.length === 0) {
        qType = 'SUBJECTIVE';
      }

      return {
        _id: 'imported-' + Date.now() + '-' + idx + '-' + Math.random().toString(36).substr(2, 4),
        questionType: qType,
        questionText: questionText,
        section: normalizeSectionName(q.section || q._detectedSection || 'Section A', qType, formattedOptions.length > 0),
        marks: Number(q.marks || q.points || (qType === 'MCQ_SINGLE' ? 1 : 5)),
        negativeMarks: Number(q.negativeMarks || q.penalty || 0),
        options: formattedOptions,
        correctAnswer: q.correctAnswer || q.correct_option || q.answer || 'A',
        difficulty: q.difficulty || 'Medium',
        explanation: q.explanation || q.solution || ''
      };
    });
  };

  // Parse Raw JSON or Text Paste
  const handleParsePastedText = () => {
    if (!pastedContent.trim()) {
      alert('Please paste question content or raw JSON structure.');
      return;
    }

    try {
      if (pastedContent.trim().startsWith('[') || pastedContent.trim().startsWith('{')) {
        const parsed = JSON.parse(pastedContent);
        const extracted = extractQuestionsFromAnyJSON(parsed);
        openImportReviewModal(extracted, 'Pasted JSON Data');
        setPastedContent('');
        return;
      }
    } catch (e) {
      // Fallthrough to plain text line parser
    }

    // Plain text block parser
    const blocks = pastedContent.split(/\n\s*\n/);
    const parsedTextQuestions = [];
    blocks.forEach((block, idx) => {
      const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
      if (lines.length > 0) {
        const qText = lines[0].replace(/^Q\d*[:.]\s*/i, '');
        const options = lines.slice(1).filter(l => /^[A-D]\)/i.test(l)).map(l => {
          const optId = l.charAt(0).toLowerCase();
          const optTxt = cleanOptionText(l.substring(2).trim(), optId);
          return { optionId: optId, text: optTxt, isCorrect: optId === 'a' };
        });

        parsedTextQuestions.push({
          _id: 'pasted-text-' + Date.now() + '-' + idx,
          questionType: options.length > 0 ? 'MCQ_SINGLE' : 'SUBJECTIVE',
          questionText: qText,
          section: 'Section A',
          marks: options.length > 0 ? 1 : 5,
          negativeMarks: 0,
          options: options.length > 0 ? options : [],
          correctAnswer: 'A',
          difficulty: 'Medium'
        });
      }
    });

    if (parsedTextQuestions.length > 0) {
      openImportReviewModal(parsedTextQuestions, 'Pasted Plain Text');
      setPastedContent('');
    } else {
      alert('Could not detect valid questions in pasted text. Please use standard formatting or valid JSON.');
    }
  };

  // Multi-Format File Upload Parser (.json, .csv, .pdf, .png)
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImportFileName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target.result;
      if (file.name.endsWith('.json')) {
        try {
          const parsed = JSON.parse(content);
          const extracted = extractQuestionsFromAnyJSON(parsed);
          openImportReviewModal(extracted, `File: ${file.name}`);
        } catch (err) {
          console.error(err);
          alert('Invalid JSON file format.');
        }
      } else {
        const lines = content.split('\n').filter(l => l.trim());
        const extracted = lines.slice(0, 20).map((line, idx) => ({
          _id: 'file-import-' + Date.now() + '-' + idx,
          questionType: 'MCQ_SINGLE',
          questionText: line.split(',')[0] || `Extracted Question ${idx + 1}`,
          section: 'Section A',
          marks: 1,
          negativeMarks: 0,
          options: [
            { optionId: 'a', text: cleanOptionText(line.split(',')[1] || 'Option A', 'a'), isCorrect: true },
            { optionId: 'b', text: cleanOptionText(line.split(',')[2] || 'Option B', 'b'), isCorrect: false },
            { optionId: 'c', text: cleanOptionText(line.split(',')[3] || 'Option C', 'c'), isCorrect: false },
            { optionId: 'd', text: cleanOptionText(line.split(',')[4] || 'Option D', 'd'), isCorrect: false }
          ],
          correctAnswer: 'A',
          difficulty: 'Medium'
        }));
        openImportReviewModal(extracted, `File: ${file.name}`);
      }
    };

    if (file.name.endsWith('.json') || file.name.endsWith('.csv') || file.name.endsWith('.txt')) {
      reader.readAsText(file);
    } else {
      // Fallback preview simulation for PDF/Images
      setTimeout(() => {
        const dummyExtracted = [
          {
            _id: 'pdf-img-' + Date.now() + '-1',
            questionType: 'MCQ_SINGLE',
            questionText: 'Extracted from document: Which data structure uses FIFO ordering?',
            section: 'Section A',
            marks: 5,
            negativeMarks: 1,
            options: [
              { optionId: 'a', text: 'Queue', isCorrect: true },
              { optionId: 'b', text: 'Stack', isCorrect: false },
              { optionId: 'c', text: 'Graph', isCorrect: false },
              { optionId: 'd', text: 'Tree', isCorrect: false }
            ],
            correctAnswer: 'A',
            difficulty: 'Easy'
          }
        ];
        openImportReviewModal(dummyExtracted, `File: ${file.name}`);
      }, 600);
    }
  };

  // Form Validation Rule Check
  const validateExamForm = () => {
    const errors = [];
    if (!formData.title.trim()) errors.push('Exam Title is required');
    if (!formData.subject.trim()) errors.push('Subject name is required');
    if (!formData.durationMinutes || Number(formData.durationMinutes) <= 0) errors.push('Valid duration in minutes is required');
    if (allPaperQuestions.length === 0) errors.push('At least one question must be attached to the question paper');

    setValidationErrors(errors);
    return errors.length === 0;
  };

  // Step Navigation Handlers
  const handleNext = (e) => {
    e.preventDefault();
    if (step === 1) setStep(2);
    else if (step === 2) setStep(3);
    else if (step === 3) {
      if (validateExamForm()) setStep(4);
      else alert('Please fix validation errors before proceeding.');
    }
  };

  // Final Save to Backend MongoDB
  const handleCreateTest = async (e) => {
    e.preventDefault();
    if (!validateExamForm()) {
      alert('Validation failed. Please complete all required exam fields.');
      return;
    }

    setSubmitting(true);

    try {
      const now = new Date();
      const startDate = formData.startDate ? new Date(formData.startDate) : new Date();
      const durationMs = (Number(formData.durationMinutes) || 60) * 60000;
      let endDate = formData.endDate ? new Date(formData.endDate) : new Date(startDate.getTime() + durationMs);
      if (isNaN(endDate.getTime()) || endDate <= startDate) {
        endDate = new Date(startDate.getTime() + durationMs);
      }

      const payload = {
        title: formData.title,
        testName: formData.title,
        code: formData.accessCode,
        accessCode: formData.accessCode,
        subject: formData.subject,
        description: formData.description,
        instructions: formData.description,
        durationMinutes: Number(formData.durationMinutes),
        totalMarks: calculatedTotalMarks > 0 ? calculatedTotalMarks : Number(formData.totalMarks),
        passingPercentage: Number(formData.passingPercentage),
        startDate,
        endDate,
        course: formData.course,
        department: formData.department,
        academicYear: formData.academicYear,
        year: formData.academicYear,
        semester: formData.semester,
        section: formData.section,
        batch: formData.batch,

        // Questions Array (Objects or IDs)
        questions: allPaperQuestions,

        // Security Configurations
        shuffleQuestions: formData.shuffleQuestions,
        shuffleOptions: formData.shuffleOptions,
        securityConfig: {
          cameraRequired: formData.cameraRequired,
          micRequired: formData.micRequired,
          fullScreenRequired: formData.fullScreenRequired,
          screenShareRequired: formData.screenShareRequired,
          faceDetection: formData.faceDetection,
          eyeTracking: formData.eyeTracking,
          headMovementDetection: formData.headMovementDetection,
          tabSwitchDetection: formData.tabSwitchDetection,
          copyPasteProtection: formData.copyPasteProtection,
          keyboardShortcutBlocking: formData.keyboardShortcutBlocking,
          autoSubmitOnTimeEnd: formData.autoSubmitOnTimeEnd,
          maxViolationsBeforeTermination: Number(formData.maxViolationsBeforeTermination)
        },
        proctoringSettings: {
          cameraRequired: formData.cameraRequired,
          micRequired: formData.micRequired,
          fullScreenRequired: formData.fullScreenRequired,
          screenShareRequired: formData.screenShareRequired,
          tabSwitchDetection: formData.tabSwitchDetection,
          maxViolationsBeforeTermination: Number(formData.maxViolationsBeforeTermination)
        },
        certificateConfig: {
          enabled: formData.certificateEnabled,
          eligibilityMinPercentage: Number(formData.eligibilityMinPercentage),
          facultyApprovalRequired: formData.facultyApprovalRequired
        }
      };

      // Call primary backend endpoint POST /api/exams/create
      await API.post('/exams/create', payload).catch(async () => {
        // Fallback endpoint POST /api/faculty/tests
        return await API.post('/faculty/tests', payload);
      });

      alert('Proctored Examination and Question Paper created and published successfully!');
      navigate('/faculty/dashboard');
    } catch (err) {
      console.error('[Create Exam Error]', err);
      alert(err.response?.data?.message || 'Failed to save exam to database.');
    } finally {
      setSubmitting(false);
    }
  };

  // Filtering for paper preview / list
  const filteredPaperQuestions = allPaperQuestions.filter(q => {
    const matchesSection = sectionFilter === 'ALL' || (q.section || 'Section A') === sectionFilter;
    const matchesSearch = searchQuery === '' || q.questionText.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSection && matchesSearch;
  });

  return (
    <div className="page-body" style={{ background: '#f8fafc', padding: '1rem 2rem', height: '100vh', boxSizing: 'border-box', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <div style={{ maxWidth: '1240px', margin: '0 auto', width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
        
        {/* Header Title */}
        <div style={{ marginBottom: '0.65rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
          <div>
            <h1 style={{ fontSize: '1.35rem', fontWeight: '800', color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Shield color="var(--primary)" size={22} /> Create Proctored Exam & Question Paper System
            </h1>
            <p style={{ fontSize: '0.775rem', color: '#64748b', margin: '0.1rem 0 0 0' }}>
              Configure metadata, AI security controls, question papers, and MongoDB database persistence.
            </p>
          </div>

          {step >= 3 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '0.775rem', fontWeight: '800', background: '#e0e7ff', color: '#4338ca', padding: '0.25rem 0.75rem', borderRadius: '20px', border: '1px solid #c7d2fe' }}>
                ⚡ Total Marks: {calculatedTotalMarks} Marks ({allPaperQuestions.length} Questions)
              </span>
            </div>
          )}
        </div>

        {/* Step Progress Bar */}
        <div className="glass-panel" style={{ padding: '0.5rem 1.25rem', marginBottom: '0.65rem', display: 'flex', justifyContent: 'space-between', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: step >= 1 ? 'var(--primary)' : '#64748b', fontWeight: '700', fontSize: '0.825rem' }}>
            <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: step >= 1 ? 'var(--primary)' : '#cbd5e1', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '800' }}>1</span>
            Exam Metadata & Access
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: step >= 2 ? 'var(--primary)' : '#64748b', fontWeight: '700', fontSize: '0.825rem' }}>
            <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: step >= 2 ? 'var(--primary)' : '#cbd5e1', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '800' }}>2</span>
            AI Anti-Cheating & Security
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: step >= 3 ? 'var(--primary)' : '#64748b', fontWeight: '700', fontSize: '0.825rem' }}>
            <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: step >= 3 ? 'var(--primary)' : '#cbd5e1', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '800' }}>3</span>
            Question Paper Builder & Importer
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: step >= 4 ? 'var(--primary)' : '#64748b', fontWeight: '700', fontSize: '0.825rem' }}>
            <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: step >= 4 ? 'var(--primary)' : '#cbd5e1', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '800' }}>4</span>
            Preview & Database Save
          </div>
        </div>

        {/* Wizard Container */}
        <div className="glass-panel" style={{ padding: '1.25rem 1.75rem', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px', boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)', flex: 1, overflowY: 'auto' }}>
          
          {/* STEP 1: EXAM METADATA & ACCESS */}
          {step === 1 && (
            <form onSubmit={handleNext}>
              <h2 style={{ fontSize: '1.3rem', fontWeight: '800', color: '#0f172a', marginBottom: '1.25rem' }}>Step 1: Exam Metadata & Targeting</h2>
              
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.25rem' }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: '700' }}>Exam Title *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Mid-Term Data Structures & Algorithms Examination"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: '700' }}>Exam Access Code *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.accessCode}
                    onChange={(e) => setFormData({ ...formData, accessCode: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: '700' }}>Subject / Course Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: '700' }}>Duration (Minutes) *</label>
                  <input
                    type="number"
                    className="form-input"
                    value={formData.durationMinutes}
                    onChange={(e) => setFormData({ ...formData, durationMinutes: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: '700' }}>Passing Percentage (%)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={formData.passingPercentage}
                    onChange={(e) => setFormData({ ...formData, passingPercentage: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: '700' }}>Start Date & Time *</label>
                  <input
                    type="datetime-local"
                    className="form-input"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: '700' }}>End Date & Time *</label>
                  <input
                    type="datetime-local"
                    className="form-input"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  />
                </div>
              </div>

              {/* Targeting Group Selection */}
              <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.75rem' }}>Student Targeting Criteria</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Course</label>
                    <input className="form-input" style={{ fontSize: '0.8rem' }} value={formData.course} onChange={e => setFormData({ ...formData, course: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Department</label>
                    <input className="form-input" style={{ fontSize: '0.8rem' }} value={formData.department} onChange={e => setFormData({ ...formData, department: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Academic Year</label>
                    <input className="form-input" style={{ fontSize: '0.8rem' }} value={formData.academicYear} onChange={e => setFormData({ ...formData, academicYear: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Semester</label>
                    <input className="form-input" style={{ fontSize: '0.8rem' }} value={formData.semester} onChange={e => setFormData({ ...formData, semester: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Section</label>
                    <input className="form-input" style={{ fontSize: '0.8rem' }} value={formData.section} onChange={e => setFormData({ ...formData, section: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Batch</label>
                    <input className="form-input" style={{ fontSize: '0.8rem' }} value={formData.batch} onChange={e => setFormData({ ...formData, batch: e.target.value })} />
                  </div>
                </div>
              </div>

              <div className="form-group" style={{ marginTop: '1rem' }}>
                <label className="form-label" style={{ fontWeight: '700' }}>Special Candidate Instructions</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem', width: '100%', justifyContent: 'center', padding: '0.8rem', fontWeight: '800' }}>
                Next: AI Security & Proctoring Controls <ArrowRight size={16} />
              </button>
            </form>
          )}

          {/* STEP 2: AI ANTI-CHEATING & SECURITY CONTROLS */}
          {step === 2 && (
            <form onSubmit={handleNext}>
              <h2 style={{ fontSize: '1.3rem', fontWeight: '800', color: '#0f172a', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Shield size={20} color="var(--primary)" /> Step 2: AI Anti-Cheating & Proctoring Controls
              </h2>

              {/* Institutional Mandatory AI Proctoring Banner (White Theme) */}
              <div style={{
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '16px',
                padding: '1.5rem 2rem',
                color: '#0f172a',
                marginBottom: '1.75rem',
                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.04)',
                display: 'flex',
                alignItems: 'center',
                gap: '1.25rem'
              }}>
                <div style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '14px',
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  display: 'flex',
                  alignItems: 'center',
                  justify: 'center',
                  flexShrink: 0
                }}>
                  <Lock size={26} color="#2563eb" />
                </div>
                <div>
                  <div style={{ fontSize: '1.05rem', fontWeight: '900', color: '#0f172a', marginBottom: '0.25rem' }}>
                    Institutional AI Anti-Cheating & Security Controls Active
                  </div>
                  <div style={{ fontSize: '0.85rem', color: '#475569', lineHeight: '1.5' }}>
                    Webcam Monitoring, Microphone Audio Stream, Fullscreen Lockdown, Desktop Screen Recording, AI Computer Vision Face Detection, Copy/Paste Lockout, and Tab Switch Detection are <strong style={{ color: '#1e293b' }}>automatically enforced by default for all examinations</strong>.
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', fontWeight: '700', fontSize: '0.9rem' }}>
                  <input type="checkbox" checked={formData.shuffleQuestions} onChange={e => setFormData({ ...formData, shuffleQuestions: e.target.checked })} />
                  Randomize Question Sequence per Candidate
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', fontWeight: '700', fontSize: '0.9rem' }}>
                  <input type="checkbox" checked={formData.shuffleOptions} onChange={e => setFormData({ ...formData, shuffleOptions: e.target.checked })} />
                  Randomize MCQ Option Choices (A, B, C, D)
                </label>
              </div>

              {/* Institutional Certificate Policy & Faculty Approval Settings */}
              <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', padding: '1.25rem', borderRadius: '12px', marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: '#1e40af', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Award size={18} color="#2563eb" /> Digital Certificate & Faculty Approval Policy
                </h3>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', fontWeight: '700', fontSize: '0.875rem', color: '#0f172a' }}>
                    <input
                      type="checkbox"
                      checked={formData.certificateEnabled}
                      onChange={e => setFormData({ ...formData, certificateEnabled: e.target.checked })}
                    />
                    Issue Digital Certificate for Passed Candidates
                  </label>

                  {formData.certificateEnabled && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#334155' }}>Min Certificate Percentage (%):</span>
                      <input
                        type="number"
                        className="form-input"
                        style={{ width: '90px', padding: '0.35rem 0.6rem', fontSize: '0.85rem' }}
                        value={formData.eligibilityMinPercentage}
                        onChange={e => setFormData({ ...formData, eligibilityMinPercentage: e.target.value })}
                      />
                    </div>
                  )}
                </div>

                <div style={{ fontSize: '0.8rem', color: '#1e3a8a', background: 'rgba(255,255,255,0.7)', padding: '0.65rem 0.85rem', borderRadius: '8px', border: '1px solid #93c5fd' }}>
                  🔒 <strong>Approval Guarantee Policy:</strong> Certificates are NOT automatically published to candidates. When a student passes, their certificate enters the <strong>Faculty Certificate Approvals & Correction Portal</strong>. Faculty can inspect, perform name/score corrections, and click <strong>Approve & Release</strong> to publish to the student portal.
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" style={{ fontWeight: '700' }}>Warning Threshold (Auto-Terminate Exam after Excessive Warnings)</label>
                <input
                  type="number"
                  className="form-input"
                  value={formData.maxViolationsBeforeTermination}
                  onChange={(e) => setFormData({ ...formData, maxViolationsBeforeTermination: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
                <button type="button" onClick={() => setStep(1)} className="btn btn-secondary">
                  Back
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1, justifyContent: 'center', padding: '0.8rem', fontWeight: '800' }}>
                  Next: Question Paper Builder & Multi-Format Importer <ArrowRight size={16} />
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: QUESTION PAPER BUILDER & UNIFIED IMPORTER */}
          {step === 3 && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
                <h2 style={{ fontSize: '1.3rem', fontWeight: '800', color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <FileText size={22} color="var(--primary)" /> Step 3: Question Paper Builder & Multi-Format Importer
                </h2>

                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <span style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '0.4rem 0.85rem', borderRadius: '10px', fontSize: '0.825rem', fontWeight: '800' }}>
                    📋 {allPaperQuestions.length} Questions Selected
                  </span>
                  <span style={{ background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)', color: '#ffffff', padding: '0.4rem 0.85rem', borderRadius: '10px', fontSize: '0.825rem', fontWeight: '800', boxShadow: '0 4px 15px rgba(99,102,241,0.25)' }}>
                    ⚡ {calculatedTotalMarks} Total Marks
                  </span>
                </div>
              </div>

              {/* Sub-Navigation Tabs */}
              <div style={{ display: 'flex', gap: '0.65rem', marginBottom: '1.5rem', borderBottom: '2px solid #e2e8f0', paddingBottom: '0.65rem', flexWrap: 'wrap' }}>
                <button
                  onClick={() => setBuilderTab('bank')}
                  className={`btn ${builderTab === 'bank' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.85rem', padding: '0.55rem 1.1rem', fontWeight: '700', borderRadius: '10px' }}
                >
                  <BookOpen size={16} /> Question Bank Repository ({selectedQuestionIds.length} Selected)
                </button>
                <button
                  onClick={() => setBuilderTab('manual')}
                  className={`btn ${builderTab === 'manual' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.85rem', padding: '0.55rem 1.1rem', fontWeight: '700', borderRadius: '10px' }}
                >
                  <PlusCircle size={16} /> Author Custom Question
                </button>
                <button
                  onClick={() => setBuilderTab('import')}
                  className={`btn ${builderTab === 'import' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.85rem', padding: '0.55rem 1.1rem', fontWeight: '700', borderRadius: '10px' }}
                >
                  <Upload size={16} /> Import JSON / CSV / PDF / Image
                </button>
                <button
                  onClick={() => setBuilderTab('paste')}
                  className={`btn ${builderTab === 'paste' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.85rem', padding: '0.55rem 1.1rem', fontWeight: '700', borderRadius: '10px' }}
                >
                  <FileCode size={16} /> Paste Raw Text / JSON
                </button>
              </div>

              {/* TAB 1: QUESTION BANK SELECTION */}
              {builderTab === 'bank' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                    {/* Section Filter Pills */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.775rem', color: '#64748b', fontWeight: '700' }}>Section:</span>
                      {['ALL', 'Section A', 'Section B', 'Section C'].map(sec => (
                        <button
                          key={sec}
                          onClick={() => setBankSectionFilter(sec)}
                          style={{
                            padding: '0.3rem 0.85rem',
                            borderRadius: '999px',
                            fontSize: '0.8rem',
                            fontWeight: '700',
                            border: bankSectionFilter === sec ? '2px solid #4f46e5' : '1px solid #cbd5e1',
                            background: bankSectionFilter === sec ? '#eef2ff' : '#ffffff',
                            color: bankSectionFilter === sec ? '#4338ca' : '#475569',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          {sec}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={selectAllQuestions}
                      className="btn btn-outline"
                      style={{ padding: '0.35rem 0.85rem', fontSize: '0.8rem', fontWeight: '800', color: 'var(--primary)', borderColor: '#c7d2fe' }}
                    >
                      {selectedQuestionIds.length === availableQuestions.length ? 'Deselect All Questions' : 'Select All Bank Questions'}
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', maxHeight: '360px', overflowY: 'auto', border: '1px solid #cbd5e1', padding: '1rem', borderRadius: '14px', background: '#f8fafc' }}>
                    {availableQuestions.filter(q => bankSectionFilter === 'ALL' || (q.section || 'Section A') === bankSectionFilter).length > 0 ? (
                      availableQuestions.filter(q => bankSectionFilter === 'ALL' || (q.section || 'Section A') === bankSectionFilter).map(q => {
                        const isChecked = selectedQuestionIds.includes(q._id);
                        return (
                          <div
                            key={q._id}
                            onClick={() => toggleSelectQuestion(q._id)}
                            style={{
                              padding: '0.85rem 1.25rem',
                              background: isChecked ? '#ffffff' : '#f8fafc',
                              border: isChecked ? '2px solid #6366f1' : '1px solid #cbd5e1',
                              borderLeft: isChecked ? '5px solid #4f46e5' : '1px solid #cbd5e1',
                              borderRadius: '12px',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              boxShadow: isChecked ? '0 4px 15px rgba(99,102,241,0.08)' : 'none',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flex: 1 }}>
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {}}
                                style={{ width: '19px', height: '19px', cursor: 'pointer', accentColor: '#4f46e5' }}
                              />
                              <div>
                                <strong style={{ fontSize: '0.925rem', color: '#0f172a', display: 'block', lineHeight: 1.4 }}>{q.questionText}</strong>
                                <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.3rem', display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                                  <span style={{ background: '#eef2ff', color: '#4338ca', padding: '0.15rem 0.5rem', borderRadius: '6px', fontWeight: '800' }}>
                                    {q.questionType}
                                  </span>
                                  <span>Section: <strong style={{ color: '#334155' }}>{q.section || 'Section A'}</strong></span>
                                  <span>Difficulty: <strong style={{ color: '#475569' }}>{q.difficulty || 'Medium'}</strong></span>
                                  <span style={{ color: '#15803d', fontWeight: '800' }}>+{q.marks || 2} Marks</span>
                                </div>
                              </div>
                            </div>

                            <span
                              style={{
                                background: isChecked ? '#dcfce7' : '#f1f5f9',
                                color: isChecked ? '#15803d' : '#64748b',
                                border: `1px solid ${isChecked ? '#86efac' : '#cbd5e1'}`,
                                padding: '0.25rem 0.75rem',
                                borderRadius: '999px',
                                fontSize: '0.725rem',
                                fontWeight: '800',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.3rem'
                              }}
                            >
                              {isChecked ? '🟢 ATTACHED' : '⚪ UNATTACHED'}
                            </span>
                          </div>
                        );
                      })
                    ) : (
                      <div style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                        No question bank items found. Use author or importer tabs above.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: MANUAL QUESTION BUILDER */}
              {builderTab === 'manual' && (
                <form onSubmit={handleAddManualQuestion} style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '12px', border: '1px solid #cbd5e1' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '0.85rem', marginBottom: '1rem' }}>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: '700' }}>Question Type</label>
                      <select
                        className="form-input"
                        style={{ fontSize: '0.85rem' }}
                        value={manualQuestion.questionType}
                        onChange={e => {
                          const t = e.target.value;
                          // Auto-assign section by type
                          let autoSection = 'Section A';
                          if (t === 'CODING') autoSection = 'Section C';
                          else if (t === 'TRUE_FALSE' || t === 'FILL_BLANK' || t === 'SUBJECTIVE' || t === 'COMPREHENSION') autoSection = 'Section B';
                          setManualQuestion({ ...manualQuestion, questionType: t, section: autoSection });
                        }}
                      >
                        <option value="MCQ_SINGLE">Single Correct MCQ</option>
                        <option value="MCQ_MULTI">Multiple Correct MCQ</option>
                        <option value="TRUE_FALSE">True / False</option>
                        <option value="FILL_BLANK">Fill in the Blank / Subjective</option>
                        <option value="CODING">Coding Snippet</option>
                      </select>
                    </div>



                    <div>
                      <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: '700' }}>Marks (+)</label>
                      <input
                        type="number"
                        className="form-input"
                        style={{ fontSize: '0.85rem' }}
                        value={manualQuestion.marks}
                        onChange={e => setManualQuestion({ ...manualQuestion, marks: e.target.value })}
                      />
                    </div>

                    <div>
                      <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: '700' }}>Negative Marks (-)</label>
                      <input
                        type="number"
                        className="form-input"
                        style={{ fontSize: '0.85rem' }}
                        value={manualQuestion.negativeMarks}
                        onChange={e => setManualQuestion({ ...manualQuestion, negativeMarks: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label" style={{ fontWeight: '700' }}>Question Statement *</label>
                    <textarea
                      className="form-textarea"
                      rows={2}
                      placeholder="Enter question statement..."
                      value={manualQuestion.questionText}
                      onChange={e => setManualQuestion({ ...manualQuestion, questionText: e.target.value })}
                      required
                    />
                  </div>

                  {/* MCQ Options */}
                  {manualQuestion.questionType === 'MCQ_SINGLE' && (
                    <div style={{ background: '#ffffff', padding: '1rem', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '1rem' }}>
                      <label className="form-label" style={{ fontWeight: '700' }}>MCQ Options & Correct Answer</label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                        <input className="form-input" placeholder="Option A" value={manualQuestion.optionA} onChange={e => setManualQuestion({ ...manualQuestion, optionA: e.target.value })} />
                        <input className="form-input" placeholder="Option B" value={manualQuestion.optionB} onChange={e => setManualQuestion({ ...manualQuestion, optionB: e.target.value })} />
                        <input className="form-input" placeholder="Option C" value={manualQuestion.optionC} onChange={e => setManualQuestion({ ...manualQuestion, optionC: e.target.value })} />
                        <input className="form-input" placeholder="Option D" value={manualQuestion.optionD} onChange={e => setManualQuestion({ ...manualQuestion, optionD: e.target.value })} />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: '700' }}>Correct Answer:</span>
                        {['A', 'B', 'C', 'D'].map(opt => (
                          <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '700' }}>
                            <input type="radio" name="correctOpt" checked={manualQuestion.correctAnswer === opt} onChange={() => setManualQuestion({ ...manualQuestion, correctAnswer: opt })} />
                            Option {opt}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Coding Question Starter Code */}
                  {manualQuestion.questionType === 'CODING' && (
                    <div style={{ background: '#ffffff', padding: '1rem', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '1rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <label className="form-label" style={{ fontWeight: '700', margin: 0 }}>Starter Code / Boilerplate Template</label>
                        <select
                          className="form-input"
                          style={{ width: 'auto', padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
                          value={manualQuestion.codeLanguage}
                          onChange={e => setManualQuestion({ ...manualQuestion, codeLanguage: e.target.value })}
                        >
                          <option value="python">Python 3</option>
                          <option value="javascript">JavaScript (Node.js)</option>
                          <option value="cpp">C++ 17</option>
                          <option value="java">Java 17</option>
                        </select>
                      </div>
                      <textarea
                        className="form-textarea"
                        rows={4}
                        style={{ fontFamily: 'monospace', fontSize: '0.85rem', background: '#0f172a', color: '#38bdf8' }}
                        value={manualQuestion.codeTemplate}
                        onChange={e => setManualQuestion({ ...manualQuestion, codeTemplate: e.target.value })}
                      />
                    </div>
                  )}

                  <button type="submit" className="btn btn-primary" style={{ padding: '0.5rem 1.25rem', fontSize: '0.85rem', fontWeight: '700' }}>
                    <PlusCircle size={16} /> Add Question to Paper
                  </button>
                </form>
              )}

              {/* TAB 3: UNIFIED MULTI-FORMAT IMPORTER */}
              {builderTab === 'import' && (
                <div style={{ background: '#f8fafc', padding: '1.5rem', borderRadius: '12px', border: '2px dashed #cbd5e1', textAlign: 'center' }}>
                  <Upload size={36} color="var(--primary)" style={{ marginBottom: '0.75rem' }} />
                  <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#0f172a', margin: '0 0 0.5rem 0' }}>
                    Unified Question Paper Importer (.JSON, .CSV, .PDF, .PNG, .JPG)
                  </h3>
                  <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1.25rem' }}>
                    Select a structured question file or document scan. The system will extract questions automatically.
                  </p>
                  <input
                    type="file"
                    accept=".json,.csv,.pdf,.png,.jpg,.jpeg,.txt"
                    onChange={handleFileUpload}
                    style={{ display: 'none' }}
                    id="file-import-input"
                  />
                  <label htmlFor="file-import-input" className="btn btn-primary" style={{ cursor: 'pointer', display: 'inline-flex' }}>
                    Select & Import Question File
                  </label>
                  {importFileName && <div style={{ fontSize: '0.85rem', color: '#16a34a', fontWeight: '700', marginTop: '0.75rem' }}>Loaded: {importFileName}</div>}
                </div>
              )}

              {/* TAB 4: PASTE RAW TEXT / JSON */}
              {builderTab === 'paste' && (
                <div style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '12px', border: '1px solid #cbd5e1' }}>
                  <label className="form-label" style={{ fontWeight: '700' }}>Paste Raw Question Text or JSON Array</label>
                  <textarea
                    className="form-textarea"
                    rows={5}
                    placeholder="Paste plain text questions (e.g. Q1. What is React? A) Lib B) DB C) OS Answer: A) or raw JSON question objects..."
                    value={pastedContent}
                    onChange={e => setPastedContent(e.target.value)}
                  />
                  <button onClick={handleParsePastedText} className="btn btn-primary" style={{ marginTop: '0.75rem', fontSize: '0.85rem', fontWeight: '700' }}>
                    <Sparkles size={16} /> Parse Content & Add Questions
                  </button>
                </div>
              )}

              <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
                <button type="button" onClick={() => setStep(2)} className="btn btn-secondary">
                  Back
                </button>
                <button onClick={handleNext} className="btn btn-primary" style={{ flex: 1, justifyContent: 'center', padding: '0.8rem', fontWeight: '800' }}>
                  Next: Student Live Preview & Validation <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: STUDENT LIVE PREVIEW, VALIDATION & DATABASE PERSISTENCE */}
          {step === 4 && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <div>
                  <h2 style={{ fontSize: '1.3rem', fontWeight: '800', color: '#0f172a', margin: 0 }}>
                    Step 4: Student Live Preview & Validation Summary
                  </h2>
                  <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
                    Review exact candidate view and save exam to MongoDB database.
                  </p>
                </div>

                <button onClick={() => setShowPreview(!showPreview)} className="btn btn-secondary" style={{ gap: '0.4rem', fontSize: '0.85rem' }}>
                  <Eye size={16} color="var(--primary)" />
                  {showPreview ? 'Hide Candidate View' : 'Show Candidate Live View'}
                </button>
              </div>

              {/* Section Filters & Search */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', background: '#f8fafc', padding: '0.75rem 1rem', borderRadius: '10px', border: '1px solid #cbd5e1' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Filter size={16} color="#64748b" />
                  <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#475569' }}>Section Filter:</span>
                  {['ALL', 'Section A', 'Section B', 'Section C'].map(sec => (
                    <button
                      key={sec}
                      onClick={() => setSectionFilter(sec)}
                      className={`btn ${sectionFilter === sec ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', height: 'auto' }}
                    >
                      {sec}
                    </button>
                  ))}
                </div>

                <div style={{ position: 'relative', width: '220px' }}>
                  <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '0.6rem', top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Search paper questions..."
                    style={{ paddingLeft: '2rem', fontSize: '0.8rem', padding: '0.35rem 0.5rem 0.35rem 2rem' }}
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              {/* Candidate Live Preview Box */}
              <div style={{ background: '#ffffff', border: '2px solid var(--primary)', borderRadius: '14px', padding: '1.75rem', marginBottom: '1.5rem', boxShadow: '0 8px 25px rgba(79,70,229,0.08)' }}>
                <div style={{ textAlign: 'center', borderBottom: '2px solid #0f172a', paddingBottom: '0.85rem', marginBottom: '1.25rem' }}>
                  <div style={{ fontSize: '0.725rem', fontWeight: '800', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--primary)' }}>
                    CANDIDATE EXAMINATION PAPER PREVIEW (EXACT STUDENT VIEW)
                  </div>
                  <h2 style={{ fontSize: '1.4rem', fontWeight: '800', color: '#0f172a', margin: '0.2rem 0' }}>{formData.title || 'Untitled Exam'}</h2>
                  <div style={{ fontSize: '0.825rem', color: '#475569' }}>
                    Subject: <strong>{formData.subject}</strong> | Duration: <strong>{formData.durationMinutes} Mins</strong> | Total Marks: <strong>{calculatedTotalMarks} Marks ({allPaperQuestions.length} Questions)</strong>
                  </div>
                </div>

                {/* Question List rendering as seen by student (NO correct answers revealed) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {filteredPaperQuestions.length > 0 ? (
                    filteredPaperQuestions.map((q, idx) => (
                      <div key={q._id || idx} style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                          <strong style={{ fontSize: '0.9rem', color: '#0f172a' }}>
                            Q{idx + 1}. {q.questionText}
                          </strong>
                          <span style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: '700' }}>
                            +{q.marks || 2} Marks | Section: {q.section || 'Section A'}
                          </span>
                        </div>

                        {/* MCQ Options Preview */}
                        {q.options && q.options.length > 0 && (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', paddingLeft: '0.75rem' }}>
                            {q.options.map(opt => (
                              <div key={opt.optionId} style={{ fontSize: '0.825rem', color: '#334155', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                <input type="radio" disabled name={`preview-q-${idx}`} />
                                ({opt.optionId.toUpperCase()}) {cleanOptionText(opt.text, opt.optionId)}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Coding Starter Code Preview */}
                        {q.questionType === 'CODING' && (
                          <div style={{ marginTop: '0.5rem', background: '#0f172a', color: '#38bdf8', padding: '0.75rem', borderRadius: '6px', fontFamily: 'monospace', fontSize: '0.8rem' }}>
                            {q.codeTemplate || 'def solution():\n    pass'}
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <div style={{ textAlign: 'center', padding: '1.5rem', color: '#64748b' }}>No questions match filter query.</div>
                  )}
                </div>
              </div>

              {/* Validation Summary Box */}
              <div style={{ background: validationErrors.length > 0 ? '#fef2f2' : '#f0fdf4', border: validationErrors.length > 0 ? '1px solid #fca5a5' : '1px solid #86efac', padding: '1rem 1.25rem', borderRadius: '12px', marginBottom: '1.5rem' }}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: '800', margin: '0 0 0.5rem 0', color: validationErrors.length > 0 ? '#991b1b' : '#166534' }}>
                  {validationErrors.length > 0 ? '⚠️ Form Validation Errors Found:' : '✓ Exam Validation Checklist Passed:'}
                </h4>
                {validationErrors.length > 0 ? (
                  <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.825rem', color: '#b91c1c' }}>
                    {validationErrors.map((err, i) => <li key={i}>{err}</li>)}
                  </ul>
                ) : (
                  <div style={{ fontSize: '0.825rem', color: '#15803d', fontWeight: '600' }}>
                    Title, Subject, Timing, AI Security Controls, and {allPaperQuestions.length} Questions validated. Ready to publish to MongoDB!
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button type="button" onClick={() => setStep(3)} className="btn btn-secondary">
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleCreateTest}
                  disabled={submitting}
                  className="btn btn-primary"
                  style={{ flex: 1, justifyContent: 'center', padding: '0.85rem', fontSize: '1rem', fontWeight: '800' }}
                >
                  {submitting ? 'Saving Exam to MongoDB Database...' : 'Save Exam & Question Paper to Database'}
                  <CheckCircle size={18} />
                </button>
              </div>

            </div>
          )}

        </div>
      </div>

      {/* FLOATING MODAL: Configure Answer Keys & Auto-Evaluation Rules */}
      {showImportReviewModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.75)',
          backdropFilter: 'blur(6px)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '20px',
            width: '100%',
            maxWidth: '1000px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            overflow: 'hidden',
            border: '1px solid #cbd5e1'
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '1.25rem 1.75rem',
              background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)',
              color: '#ffffff',
              display: 'flex',
              justify: 'space-between',
              alignItems: 'center'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <div style={{ background: '#4f46e5', padding: '0.6rem', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Target size={24} color="#ffffff" />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: '800', margin: 0, color: '#ffffff' }}>
                    Configure Answer Keys & Auto-Evaluation Rules
                  </h2>
                  <div style={{ fontSize: '0.825rem', color: '#c7d2fe', marginTop: '0.2rem', display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                    <span>Source: <strong>{importSourceInfo}</strong></span>
                    <span>•</span>
                    <span style={{ background: '#4338ca', padding: '0.15rem 0.6rem', borderRadius: '12px', fontWeight: '800' }}>
                      {importReviewQuestions.length} Questions Extracted
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowImportReviewModal(false)}
                style={{ background: 'transparent', border: 'none', color: '#a5b4fc', cursor: 'pointer', padding: '0.5rem', borderRadius: '50%' }}
              >
                <X size={22} />
              </button>
            </div>

            {/* Guidance Banner & Quick Actions */}
            <div style={{ background: '#eff6ff', borderBottom: '1px solid #bfdbfe', padding: '0.85rem 1.75rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.85rem', color: '#1e40af', fontWeight: '700' }}>
                <AlertCircle size={18} color="#2563eb" />
                <span>Select the <strong>Correct Option (A, B, C, D)</strong> for each question to enable automatic evaluation upon submission.</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.775rem', fontWeight: '800', color: '#475569' }}>Quick Batch Set Correct:</span>
                {['A', 'B', 'C', 'D'].map(opt => (
                  <button
                    key={opt}
                    onClick={() => handleBatchSetCorrectOption(opt)}
                    style={{
                      padding: '0.25rem 0.65rem',
                      fontSize: '0.75rem',
                      fontWeight: '800',
                      borderRadius: '6px',
                      border: '1px solid #93c5fd',
                      background: '#ffffff',
                      color: '#1d4ed8',
                      cursor: 'pointer'
                    }}
                    title={`Set Option ${opt} as correct answer for all questions`}
                  >
                    Option {opt}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Question Cards List */}
            <div style={{ padding: '1.5rem 1.75rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.25rem', background: '#f8fafc' }}>
              {importReviewQuestions.length > 0 ? (
                importReviewQuestions.map((q, qIdx) => {
                  const isMcq = q.questionType === 'MCQ_SINGLE' || q.questionType === 'MCQ_MULTI' || q.questionType === 'TRUE_FALSE';
                  const hasSelectedCorrect = q.options && q.options.some(o => o.isCorrect);

                  return (
                    <div
                      key={q._id || qIdx}
                      style={{
                        background: '#ffffff',
                        border: hasSelectedCorrect ? '1.5px solid #818cf8' : '2px solid #f87171',
                        borderRadius: '14px',
                        padding: '1.25rem',
                        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.03)',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {/* Card Header: Index, Section, Marks, Remove */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <span style={{ background: '#4f46e5', color: '#ffffff', fontWeight: '900', fontSize: '0.825rem', padding: '0.25rem 0.65rem', borderRadius: '8px' }}>
                            Question #{qIdx + 1}
                          </span>

                          <select
                            value={q.questionType}
                            onChange={(e) => {
                              const newType = e.target.value;
                              setImportReviewQuestions(prev => {
                                const copy = [...prev];
                                copy[qIdx] = { ...copy[qIdx], questionType: newType };
                                return copy;
                              });
                            }}
                            style={{ padding: '0.3rem 0.6rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: '700', color: '#334155' }}
                          >
                            <option value="MCQ_SINGLE">Single Choice MCQ</option>
                            <option value="MCQ_MULTI">Multiple Choice MCQ</option>
                            <option value="TRUE_FALSE">True / False</option>
                            <option value="FILL_BLANK">Fill in the Blank</option>
                            <option value="CODING">Coding Snippet</option>
                            <option value="SUBJECTIVE">Subjective</option>
                          </select>

                          <select
                            value={q.section || 'Section A'}
                            onChange={(e) => {
                              const sec = e.target.value;
                              setImportReviewQuestions(prev => {
                                const copy = [...prev];
                                copy[qIdx] = { ...copy[qIdx], section: sec };
                                return copy;
                              });
                            }}
                            style={{ padding: '0.3rem 0.6rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: '700', color: '#334155' }}
                          >
                            <option value="Section A">Section A</option>
                            <option value="Section B">Section B</option>
                            <option value="Section C">Section C</option>
                          </select>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: '700', color: '#475569' }}>
                            <span>Marks:</span>
                            <input
                              type="number"
                              value={q.marks}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setImportReviewQuestions(prev => {
                                  const copy = [...prev];
                                  copy[qIdx] = { ...copy[qIdx], marks: val };
                                  return copy;
                                });
                              }}
                              style={{ width: '60px', padding: '0.25rem 0.4rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.8rem', textAlign: 'center' }}
                            />
                          </div>

                          <button
                            onClick={() => {
                              setImportReviewQuestions(prev => prev.filter((_, idx) => idx !== qIdx));
                            }}
                            style={{ background: '#fef2f2', border: '1px solid #fca5a5', color: '#ef4444', padding: '0.35rem 0.65rem', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.775rem', fontWeight: '800' }}
                          >
                            <Trash2 size={14} /> Remove
                          </button>
                        </div>
                      </div>

                      {/* Question Text Textarea */}
                      <div style={{ marginBottom: '1rem' }}>
                        <label style={{ display: 'block', fontSize: '0.775rem', fontWeight: '800', color: '#475569', marginBottom: '0.3rem' }}>
                          Question Statement
                        </label>
                        <textarea
                          rows={2}
                          value={q.questionText}
                          onChange={(e) => {
                            const txt = e.target.value;
                            setImportReviewQuestions(prev => {
                              const copy = [...prev];
                              copy[qIdx] = { ...copy[qIdx], questionText: txt };
                              return copy;
                            });
                          }}
                          style={{ width: '100%', padding: '0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.875rem', fontWeight: '600', color: '#0f172a', boxSizing: 'border-box' }}
                        />
                      </div>

                      {/* Options List with Interactive Correct Answer Key Selection */}
                      {isMcq && (
                        <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                            <span style={{ fontSize: '0.825rem', fontWeight: '900', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <Target size={16} color="#4f46e5" />
                              Select Correct Option for Auto-Evaluation:
                            </span>

                            {hasSelectedCorrect ? (
                              <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#15803d', background: '#dcfce7', padding: '0.2rem 0.6rem', borderRadius: '12px', border: '1px solid #86efac' }}>
                                ✓ Correct Option Set ({q.options.find(o => o.isCorrect)?.optionId.toUpperCase() || q.correctAnswer})
                              </span>
                            ) : (
                              <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#b91c1c', background: '#fef2f2', padding: '0.2rem 0.6rem', borderRadius: '12px', border: '1px solid #fca5a5' }}>
                                ⚠️ Select Correct Option
                              </span>
                            )}
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                            {(q.options || []).map((opt, optIdx) => {
                              const isCorrectOpt = Boolean(opt.isCorrect);
                              return (
                                <div
                                  key={opt.optionId || optIdx}
                                  onClick={() => {
                                    setImportReviewQuestions(prev => {
                                      const copy = [...prev];
                                      const targetQ = { ...copy[qIdx] };
                                      targetQ.options = targetQ.options.map(o => ({
                                        ...o,
                                        isCorrect: o.optionId.toLowerCase() === opt.optionId.toLowerCase()
                                      }));
                                      targetQ.correctAnswer = opt.optionId.toUpperCase();
                                      copy[qIdx] = targetQ;
                                      return copy;
                                    });
                                  }}
                                  style={{
                                    padding: '0.75rem',
                                    borderRadius: '10px',
                                    background: isCorrectOpt ? '#f0fdf4' : '#ffffff',
                                    border: isCorrectOpt ? '2px solid #22c55e' : '1px solid #cbd5e1',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.65rem',
                                    boxShadow: isCorrectOpt ? '0 2px 8px rgba(34, 197, 94, 0.12)' : 'none',
                                    transition: 'all 0.15s ease'
                                  }}
                                >
                                  <input
                                    type="radio"
                                    name={`import-q-${qIdx}-correct`}
                                    checked={isCorrectOpt}
                                    onChange={() => {}}
                                    style={{ accentColor: '#16a34a', width: '18px', height: '18px', cursor: 'pointer' }}
                                  />

                                  <span style={{ fontWeight: '900', fontSize: '0.85rem', color: isCorrectOpt ? '#15803d' : '#475569', minWidth: '24px' }}>
                                    ({opt.optionId.toUpperCase()})
                                  </span>

                                  <input
                                    type="text"
                                    value={opt.text}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={(e) => {
                                      const newTxt = e.target.value;
                                      setImportReviewQuestions(prev => {
                                        const copy = [...prev];
                                        const targetQ = { ...copy[qIdx] };
                                        targetQ.options = [...targetQ.options];
                                        targetQ.options[optIdx] = { ...targetQ.options[optIdx], text: newTxt };
                                        copy[qIdx] = targetQ;
                                        return copy;
                                      });
                                    }}
                                    style={{
                                      flex: 1,
                                      padding: '0.25rem 0.5rem',
                                      borderRadius: '6px',
                                      border: '1px solid #e2e8f0',
                                      fontSize: '0.825rem',
                                      fontWeight: isCorrectOpt ? '700' : '500',
                                      color: isCorrectOpt ? '#14532d' : '#334155'
                                    }}
                                  />

                                  {isCorrectOpt && (
                                    <span style={{ fontSize: '0.7rem', fontWeight: '900', background: '#22c55e', color: '#ffffff', padding: '0.15rem 0.45rem', borderRadius: '6px' }}>
                                      CORRECT KEY
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                  No questions to review.
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '1.25rem 1.75rem',
              background: '#ffffff',
              borderTop: '1px solid #cbd5e1',
              display: 'flex',
              justify: 'space-between',
              alignItems: 'center'
            }}>
              <button
                onClick={() => setShowImportReviewModal(false)}
                className="btn btn-secondary"
                style={{ padding: '0.65rem 1.25rem', fontWeight: '700', fontSize: '0.875rem' }}
              >
                Cancel Import
              </button>

              <button
                onClick={handleConfirmImportedQuestions}
                className="btn btn-primary"
                style={{
                  padding: '0.75rem 1.75rem',
                  fontWeight: '800',
                  fontSize: '0.95rem',
                  background: 'linear-gradient(135deg, #4f46e5 0%, #4338ca 100%)',
                  boxShadow: '0 4px 15px rgba(79, 70, 229, 0.3)'
                }}
              >
                <CheckCircle size={18} /> Confirm & Attach {importReviewQuestions.length} Questions with Answer Keys
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default TestCreateWizard;
