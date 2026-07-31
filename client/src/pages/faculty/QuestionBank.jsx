import React, { useState, useEffect } from 'react';
import API from '../../services/api';
import Modal from '../../components/ui/Modal';
import {
  HelpCircle,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  Upload,
  Eye,
  FileText,
  Code,
  CheckSquare,
  Search,
  Copy,
  Sparkles,
  Layers,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';

const QuestionBank = () => {
  const [questions, setQuestions] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Duplicate Resolution Modal State
  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);
  const [duplicatePairs, setDuplicatePairs] = useState([]);
  const [currentDupIndex, setCurrentDupIndex] = useState(0);

  // Form State
  const [questionType, setQuestionType] = useState('MCQ_SINGLE');
  const [questionText, setQuestionText] = useState('');
  const [options, setOptions] = useState([
    { optionId: 'opt_1', text: '', isCorrect: true },
    { optionId: 'opt_2', text: '', isCorrect: false }
  ]);
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [codeTemplate, setCodeTemplate] = useState('');
  const [marks, setMarks] = useState(2);
  const [negativeMarks, setNegativeMarks] = useState(0.5);
  const [difficulty, setDifficulty] = useState('Medium');
  const [explanation, setExplanation] = useState('');
  const [section, setSection] = useState('Section A');
  const [submitting, setSubmitting] = useState(false);
  const [previewQuestionIndex, setPreviewQuestionIndex] = useState(0);

  useEffect(() => {
    fetchQuestions();
  }, []);

  const fetchQuestions = async () => {
    try {
      const res = await API.get('/faculty/questions');
      setQuestions(res.data.questions || []);
    } catch (err) {
      console.error(err);
    }
  };

  // Smart Duplicate Detection Algorithm
  const scanForDuplicates = () => {
    const pairs = [];
    const normalized = questions.map(q => ({
      ...q,
      cleanText: (q.questionText || '').trim().toLowerCase().replace(/\s+/g, ' ')
    }));

    for (let i = 0; i < normalized.length; i++) {
      for (let j = i + 1; j < normalized.length; j++) {
        const qA = normalized[i];
        const qB = normalized[j];

        // 100% exact statement match
        if (qA.cleanText && qA.cleanText === qB.cleanText) {
          pairs.push({ primary: questions[i], duplicate: questions[j] });
        }
      }
    }

    setDuplicatePairs(pairs);
    setCurrentDupIndex(0);
    if (pairs.length === 0) {
      alert('✓ Excellent! No duplicate questions found in your Question Bank repository.');
    } else {
      setIsDuplicateModalOpen(true);
    }
  };

  const handleMergeQuestions = async (primaryQ, duplicateQ) => {
    try {
      // Keep Primary Question and delete Duplicate Record from MongoDB
      await API.delete(`/faculty/questions/${duplicateQ._id}`);
      alert(`✓ Merged successfully! Retained original question as 1 single item and removed duplicate record.`);

      const updatedPairs = duplicatePairs.filter(
        pair => pair.duplicate._id !== duplicateQ._id && pair.primary._id !== duplicateQ._id
      );
      setDuplicatePairs(updatedPairs);
      fetchQuestions();

      if (updatedPairs.length === 0) {
        setIsDuplicateModalOpen(false);
      } else if (currentDupIndex >= updatedPairs.length) {
        setCurrentDupIndex(0);
      }
    } catch (err) {
      console.error('[Merge Error]', err);
      alert('Failed to merge questions.');
    }
  };

  const handleDeleteDuplicateOnly = async (qIdToDelete) => {
    try {
      await API.delete(`/faculty/questions/${qIdToDelete}`);
      const updatedPairs = duplicatePairs.filter(
        pair => pair.duplicate._id !== qIdToDelete && pair.primary._id !== qIdToDelete
      );
      setDuplicatePairs(updatedPairs);
      fetchQuestions();

      if (updatedPairs.length === 0) {
        setIsDuplicateModalOpen(false);
      } else if (currentDupIndex >= updatedPairs.length) {
        setCurrentDupIndex(0);
      }
    } catch (err) {
      console.error('[Delete Duplicate Error]', err);
    }
  };

  const resetForm = () => {
    setEditingQuestion(null);
    setQuestionType('MCQ_SINGLE');
    setQuestionText('');
    setOptions([
      { optionId: 'opt_1', text: '', isCorrect: true },
      { optionId: 'opt_2', text: '', isCorrect: false }
    ]);
    setCorrectAnswer('');
    setCodeTemplate('');
    setMarks(2);
    setNegativeMarks(0.5);
    setDifficulty('Medium');
    setExplanation('');
    setSection('Section A'); // MCQ_SINGLE default → Section A
  };

  const handleOpenCreate = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleOpenEdit = (q) => {
    setEditingQuestion(q);
    setQuestionType(q.questionType || 'MCQ_SINGLE');
    setQuestionText(q.questionText || '');
    setOptions(q.options && q.options.length > 0 ? q.options.map(o => ({ ...o })) : [
      { optionId: 'opt_1', text: '', isCorrect: true },
      { optionId: 'opt_2', text: '', isCorrect: false }
    ]);
    setCorrectAnswer(q.correctAnswer || '');
    setCodeTemplate(q.codeTemplate || '');
    setMarks(q.marks ?? 2);
    setNegativeMarks(q.negativeMarks ?? 0.5);
    setDifficulty(q.difficulty || 'Medium');
    setExplanation(q.explanation || '');
    setSection(q.section || 'Section A');
    setIsModalOpen(true);
  };

  const handleDeleteQuestion = async (qId) => {
    // Instant deletion without confirmation prompt
    try {
      setQuestions(prev => prev.filter(q => q._id !== qId));
      await API.delete(`/faculty/questions/${qId}`);
      fetchQuestions();
    } catch (err) {
      console.error('[Delete Question Error]', err);
      fetchQuestions();
    }
  };

  const handleAddOption = () => {
    const newId = `opt_${options.length + 1}`;
    setOptions([...options, { optionId: newId, text: '', isCorrect: false }]);
  };

  const handleRemoveOption = (index) => {
    if (options.length <= 2) return;
    setOptions(options.filter((_, idx) => idx !== index));
  };

  const handleOptionChange = (index, field, value) => {
    const updated = [...options];
    if (field === 'isCorrect' && questionType === 'MCQ_SINGLE') {
      updated.forEach(o => o.isCorrect = false);
      updated[index].isCorrect = true;
    } else {
      updated[index][field] = value;
    }
    setOptions(updated);
  };

  const handleImportJSON = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const parsed = JSON.parse(evt.target.result);
        const qArray = Array.isArray(parsed) ? parsed : (parsed.questions || []);
        if (qArray.length === 0) {
          alert('Invalid JSON structure. Expecting an array of question objects.');
          return;
        }

        let importedCount = 0;
        for (const q of qArray) {
          await API.post('/faculty/questions', {
            questionText: q.questionText || q.question || 'Imported Question',
            questionType: q.questionType || 'MCQ_SINGLE',
            options: q.options || [],
            correctAnswer: q.correctAnswer || '',
            codeTemplate: q.codeTemplate || '',
            marks: Number(q.marks) || 2,
            negativeMarks: Number(q.negativeMarks) || 0.5,
            difficulty: q.difficulty || 'Medium',
            explanation: q.explanation || ''
          }).catch(() => null);
          importedCount++;
        }

        alert(`Successfully imported ${importedCount} questions into Question Bank!`);
        fetchQuestions();
      } catch (err) {
        alert('Failed to parse JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        questionText,
        questionType,
        options,
        correctAnswer,
        codeTemplate,
        marks: Number(marks),
        negativeMarks: Number(negativeMarks),
        difficulty,
        explanation,
        section
      };

      if (editingQuestion) {
        await API.put(`/faculty/questions/${editingQuestion._id}`, payload);
        alert('Question updated successfully!');
      } else {
        await API.post('/faculty/questions', payload);
        alert('Question added to Bank successfully!');
      }

      setIsModalOpen(false);
      resetForm();
      fetchQuestions();
    } catch (err) {
      console.error('[Submit Question Error]', err);
      alert(err.response?.data?.message || 'Failed to save question');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredQuestions = questions.filter(q => {
    if (!searchQuery) return true;
    const text = (q.questionText || '').toLowerCase();
    const type = (q.questionType || '').toLowerCase();
    const diff = (q.difficulty || '').toLowerCase();
    const qTerm = searchQuery.toLowerCase();
    return text.includes(qTerm) || type.includes(qTerm) || diff.includes(qTerm);
  });

  const currentPreviewQ = questions[previewQuestionIndex] || null;
  const currentPair = duplicatePairs[currentDupIndex] || null;

  return (
    <div className="page-body" style={{ background: '#f8fafc', padding: '2rem 3rem', minHeight: '100vh' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
        
        {/* Header Title & Actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <HelpCircle color="var(--primary)" size={28} /> Question Bank Repository & Builder
            </h1>
            <p style={{ fontSize: '0.875rem', color: '#64748b', margin: '0.25rem 0 0 0' }}>
              Curate, edit, merge duplicates, and manage reusable test items across Single/Multi MCQ, Coding Snippets, and Subjective prompts.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={scanForDuplicates}
              className="btn btn-outline"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.85rem',
                background: '#fff3ed',
                color: '#ea580c',
                border: '1px solid #ffedd5',
                fontWeight: '800'
              }}
            >
              <Sparkles size={16} color="#ea580c" /> Find & Merge Duplicates
            </button>

            <label className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', cursor: 'pointer' }}>
              <Upload size={16} /> Import JSON File
              <input type="file" accept=".json" onChange={handleImportJSON} style={{ display: 'none' }} />
            </label>

            {questions.length > 0 && (
              <button onClick={() => setIsPreviewOpen(true)} className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
                <Eye size={16} color="var(--primary)" /> Live Student Preview
              </button>
            )}

            <button onClick={handleOpenCreate} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
              <Plus size={18} /> Create New Question
            </button>
          </div>
        </div>

        {/* Search Bar & Filter Options */}
        <div style={{ marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ position: 'relative', width: '340px' }}>
            <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="form-input"
              placeholder="Search question text, type, or difficulty..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '2.4rem', fontSize: '0.85rem', background: '#ffffff', borderRadius: '10px' }}
            />
          </div>

          <div style={{ fontSize: '0.825rem', fontWeight: '700', color: '#64748b' }}>
            Showing {filteredQuestions.length} of {questions.length} Items in Repository
          </div>
        </div>

        {/* Question Bank Data Table */}
        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px', overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.03)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #cbd5e1', color: '#475569', fontWeight: '700' }}>
                <th style={{ padding: '0.9rem 1.25rem' }}>Type</th>
                <th style={{ padding: '0.9rem 1rem' }}>Question Statement</th>
                <th style={{ padding: '0.9rem 1rem' }}>Difficulty</th>
                <th style={{ padding: '0.9rem 1rem' }}>Marks (+)</th>
                <th style={{ padding: '0.9rem 1rem' }}>Negative (-)</th>
                <th style={{ padding: '0.9rem 1.25rem', textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredQuestions.length > 0 ? (
                filteredQuestions.map(q => (
                  <tr key={q._id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '0.9rem 1.25rem' }}>
                      <span style={{ background: '#eef2ff', color: '#4338ca', border: '1px solid #c7d2fe', padding: '0.2rem 0.6rem', borderRadius: '6px', fontSize: '0.725rem', fontWeight: '800' }}>
                        {q.questionType}
                      </span>
                    </td>
                    <td style={{ padding: '0.9rem 1rem', color: '#0f172a', fontWeight: '700', maxWidth: '420px', lineHeight: 1.4 }}>
                      {q.questionText}
                    </td>
                    <td style={{ padding: '0.9rem 1rem', color: '#475569', fontWeight: '600' }}>
                      {q.difficulty || 'Medium'}
                    </td>
                    <td style={{ padding: '0.9rem 1rem', color: '#15803d', fontWeight: '800' }}>
                      +{q.marks}
                    </td>
                    <td style={{ padding: '0.9rem 1rem', color: '#b91c1c', fontWeight: '800' }}>
                      -{q.negativeMarks}
                    </td>
                    <td style={{ padding: '0.9rem 1.25rem', textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                        <button
                          onClick={() => handleOpenEdit(q)}
                          style={{
                            padding: '0.35rem 0.75rem',
                            borderRadius: '8px',
                            background: '#eef2ff',
                            color: '#4f46e5',
                            border: '1px solid #c7d2fe',
                            fontWeight: '800',
                            fontSize: '0.775rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}
                          title="Edit Question Details"
                        >
                          <Edit3 size={14} /> Edit
                        </button>

                        <button
                          onClick={() => handleDeleteQuestion(q._id)}
                          style={{
                            padding: '0.35rem 0.75rem',
                            borderRadius: '8px',
                            background: '#fef2f2',
                            color: '#dc2626',
                            border: '1px solid #fca5a5',
                            fontWeight: '800',
                            fontSize: '0.775rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}
                          title="Delete Question"
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '4rem 2rem', color: '#94a3b8' }}>
                    <HelpCircle size={40} color="#cbd5e1" style={{ marginBottom: '0.5rem' }} />
                    <div style={{ fontSize: '1rem', fontWeight: '700', color: '#475569' }}>No Questions Found</div>
                    <p style={{ fontSize: '0.825rem', margin: '0.25rem 0 0 0' }}>Click "Create New Question" or "Import JSON File" to build your paper repository.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

      </div>

      {/* ── Modal: Duplicate Question Resolution & Preview Comparison ────── */}
      <Modal isOpen={isDuplicateModalOpen} onClose={() => setIsDuplicateModalOpen(false)} title="Duplicate Question Resolution & Preview">
        {currentPair ? (
          <div style={{ maxWidth: '780px', margin: '0 auto' }}>
            <div style={{ background: '#fff7ed', border: '1px solid #fdba74', borderRadius: '12px', padding: '1rem 1.25rem', marginBottom: '1.5rem', color: '#c2410c', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <AlertTriangle size={24} color="#ea580c" />
              <div>
                <div style={{ fontSize: '0.9rem', fontWeight: '800' }}>
                  Duplicate Question Pair {currentDupIndex + 1} of {duplicatePairs.length}
                </div>
                <div style={{ fontSize: '0.775rem', marginTop: '0.15rem' }}>
                  Both records contain identical question text in MongoDB. Review both items below to merge them into 1 question or delete one record.
                </div>
              </div>
            </div>

            {/* Side-by-Side Comparison Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginBottom: '1.75rem' }}>
              {/* Question A (Primary Record) */}
              <div style={{ background: '#ffffff', border: '2px solid #6366f1', borderRadius: '14px', padding: '1.25rem', boxShadow: '0 4px 15px rgba(99,102,241,0.08)', position: 'relative' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <span style={{ fontSize: '0.7rem', fontWeight: '800', background: '#eef2ff', color: '#4338ca', padding: '0.2rem 0.6rem', borderRadius: '6px' }}>
                    RECORD A (PRIMARY)
                  </span>
                  <span style={{ fontSize: '0.7rem', color: '#64748b' }}>+{currentPair.primary.marks} Marks</span>
                </div>

                <div style={{ fontSize: '0.9rem', fontWeight: '800', color: '#0f172a', marginBottom: '1rem', lineHeight: 1.4 }}>
                  {currentPair.primary.questionText}
                </div>

                {currentPair.primary.options && currentPair.primary.options.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '1rem' }}>
                    {currentPair.primary.options.map((opt, i) => (
                      <div key={i} style={{ fontSize: '0.775rem', padding: '0.4rem 0.65rem', borderRadius: '6px', background: opt.isCorrect ? '#dcfce7' : '#f8fafc', color: opt.isCorrect ? '#15803d' : '#475569', border: `1px solid ${opt.isCorrect ? '#86efac' : '#cbd5e1'}`, fontWeight: opt.isCorrect ? '800' : '500' }}>
                        {String.fromCharCode(65 + i)}. {opt.text} {opt.isCorrect && '✓'}
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                  MongoDB ID: <code>{currentPair.primary._id}</code>
                </div>
              </div>

              {/* Question B (Duplicate Record) */}
              <div style={{ background: '#ffffff', border: '2px solid #ef4444', borderRadius: '14px', padding: '1.25rem', boxShadow: '0 4px 15px rgba(239,68,68,0.08)', position: 'relative' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <span style={{ fontSize: '0.7rem', fontWeight: '800', background: '#fef2f2', color: '#dc2626', padding: '0.2rem 0.6rem', borderRadius: '6px' }}>
                    RECORD B (DUPLICATE)
                  </span>
                  <span style={{ fontSize: '0.7rem', color: '#64748b' }}>+{currentPair.duplicate.marks} Marks</span>
                </div>

                <div style={{ fontSize: '0.9rem', fontWeight: '800', color: '#0f172a', marginBottom: '1rem', lineHeight: 1.4 }}>
                  {currentPair.duplicate.questionText}
                </div>

                {currentPair.duplicate.options && currentPair.duplicate.options.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '1rem' }}>
                    {currentPair.duplicate.options.map((opt, i) => (
                      <div key={i} style={{ fontSize: '0.775rem', padding: '0.4rem 0.65rem', borderRadius: '6px', background: opt.isCorrect ? '#dcfce7' : '#f8fafc', color: opt.isCorrect ? '#15803d' : '#475569', border: `1px solid ${opt.isCorrect ? '#86efac' : '#cbd5e1'}`, fontWeight: opt.isCorrect ? '800' : '500' }}>
                        {String.fromCharCode(65 + i)}. {opt.text} {opt.isCorrect && '✓'}
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                  MongoDB ID: <code>{currentPair.duplicate._id}</code>
                </div>
              </div>
            </div>

            {/* Resolution Action Controls */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', padding: '1rem', borderRadius: '12px', border: '1px solid #cbd5e1' }}>
              <button
                onClick={() => handleMergeQuestions(currentPair.primary, currentPair.duplicate)}
                className="btn btn-primary"
                style={{
                  background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                  fontWeight: '800',
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                <Layers size={16} /> Merge Both into 1 Question (Delete Duplicate Record)
              </button>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  onClick={() => handleDeleteDuplicateOnly(currentPair.duplicate._id)}
                  className="btn btn-outline"
                  style={{ color: '#dc2626', borderColor: '#fca5a5', fontSize: '0.8rem', fontWeight: '800' }}
                >
                  <Trash2 size={14} /> Delete Record B
                </button>

                {duplicatePairs.length > 1 && (
                  <button
                    onClick={() => setCurrentDupIndex(prev => (prev + 1) % duplicatePairs.length)}
                    className="btn btn-secondary"
                    style={{ fontSize: '0.8rem' }}
                  >
                    Skip Pair <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div style={{ padding: '2rem', textAlign: 'center' }}>No duplicates to resolve.</div>
        )}
      </Modal>

      {/* Modal: Create / Edit Question */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingQuestion ? "Edit Question Item" : "Author Question Bank Item"}>
        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Question Type *</label>
              <select
                className="form-select"
                value={questionType}
                onChange={(e) => {
                  const t = e.target.value;
                  setQuestionType(t);
                  // Auto-assign default section based on question type
                  if (t === 'MCQ_SINGLE' || t === 'MCQ_MULTI') setSection('Section A');
                  else if (t === 'TRUE_FALSE' || t === 'FILL_BLANK') setSection('Section B');
                  else if (t === 'CODING') setSection('Section C');
                }}
              >
                <option value="MCQ_SINGLE">Single Correct MCQ</option>
                <option value="MCQ_MULTI">Multiple Correct MCQ</option>
                <option value="TRUE_FALSE">True / False</option>
                <option value="FILL_BLANK">Fill in the Blank / Subjective</option>
                <option value="CODING">Coding Snippet</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Difficulty Level</label>
              <select
                className="form-select"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
          </div>



          <div className="form-group">
            <label className="form-label">Question Text *</label>
            <textarea
              className="form-textarea"
              rows={3}
              placeholder="State the problem prompt clearly..."
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              required
            />
          </div>

          {/* Type Specific Fields */}
          {(questionType === 'MCQ_SINGLE' || questionType === 'MCQ_MULTI') && (
            <div className="form-group">
              <label className="form-label">Multiple Choice Options</label>
              {options.map((opt, idx) => (
                <div key={opt.optionId || idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <input
                    type={questionType === 'MCQ_SINGLE' ? 'radio' : 'checkbox'}
                    name="correctOption"
                    checked={opt.isCorrect}
                    onChange={(e) => handleOptionChange(idx, 'isCorrect', e.target.checked)}
                  />
                  <input
                    type="text"
                    className="form-input"
                    placeholder={`Option ${idx + 1}`}
                    value={opt.text}
                    onChange={(e) => handleOptionChange(idx, 'text', e.target.value)}
                    required
                  />
                  {options.length > 2 && (
                    <button type="button" onClick={() => handleRemoveOption(idx)} style={{ background: 'transparent', border: 'none', color: '#dc2626', cursor: 'pointer' }}>
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
              <button type="button" onClick={handleAddOption} className="btn btn-outline" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', marginTop: '0.35rem' }}>
                + Add Option
              </button>
            </div>
          )}

          {(questionType === 'FILL_BLANK' || questionType === 'CODING') && (
            <div className="form-group">
              <label className="form-label">Expected Answer / Key Result</label>
              <input
                type="text"
                className="form-input"
                placeholder="Expected evaluation text..."
                value={correctAnswer}
                onChange={(e) => setCorrectAnswer(e.target.value)}
              />
            </div>
          )}

          {questionType === 'CODING' && (
            <div className="form-group">
              <label className="form-label">Code Template Boilerplate</label>
              <textarea
                className="form-textarea"
                rows={3}
                style={{ fontFamily: 'monospace' }}
                value={codeTemplate}
                onChange={(e) => setCodeTemplate(e.target.value)}
              />
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Marks (+)</label>
              <input
                type="number"
                className="form-input"
                value={marks}
                onChange={(e) => setMarks(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Negative Marks (-)</label>
              <input
                type="number"
                step="0.25"
                className="form-input"
                value={negativeMarks}
                onChange={(e) => setNegativeMarks(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%', marginTop: '1rem' }}>
            {submitting ? 'Saving...' : editingQuestion ? 'Update Question in Bank' : 'Save Question to Bank'}
          </button>
        </form>
      </Modal>

      {/* ── Modal: Live Student Question Paper Preview ───────────────────── */}
      <Modal isOpen={isPreviewOpen} onClose={() => setIsPreviewOpen(false)} title="Student Exam View Preview">
        {currentPreviewQ ? (
          <div style={{ maxWidth: '640px', margin: '0 auto', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '1.5rem', boxShadow: '0 4px 20px rgba(0,0,0,0.06)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem', fontSize: '0.8rem', color: '#64748b' }}>
              <span>Question {previewQuestionIndex + 1} of {questions.length}</span>
              <span style={{ color: 'var(--primary)', fontWeight: '800' }}>{currentPreviewQ.marks} Marks</span>
            </div>

            <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#0f172a', marginBottom: '1.25rem' }}>
              {currentPreviewQ.questionText}
            </h3>

            {currentPreviewQ.options && currentPreviewQ.options.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {currentPreviewQ.options.map(opt => (
                  <div key={opt.optionId} style={{ padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '0.875rem', color: '#334155' }}>
                    {opt.text}
                  </div>
                ))}
              </div>
            ) : (
              <textarea className="form-textarea" rows={4} placeholder="Candidate text response area…" disabled />
            )}

            <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                disabled={previewQuestionIndex === 0}
                onClick={() => setPreviewQuestionIndex(prev => prev - 1)}
                className="btn btn-outline"
                style={{ fontSize: '0.8rem' }}
              >
                Previous
              </button>

              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>LIVE PREVIEW MODE</span>

              <button
                disabled={previewQuestionIndex === questions.length - 1}
                onClick={() => setPreviewQuestionIndex(prev => prev + 1)}
                className="btn btn-primary"
                style={{ fontSize: '0.8rem' }}
              >
                Next
              </button>
            </div>
          </div>
        ) : (
          <div style={{ padding: '2rem', textAlign: 'center' }}>No questions available for preview.</div>
        )}
      </Modal>

    </div>
  );
};

export default QuestionBank;
