const fs = require('fs');
const path = require('path');

const FALLBACK_FILE = path.join(__dirname, '..', 'data', 'fallback_exams.json');

const saveFallbackExam = (examData) => {
  try {
    const dir = path.dirname(FALLBACK_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    let existing = [];
    if (fs.existsSync(FALLBACK_FILE)) {
      const raw = fs.readFileSync(FALLBACK_FILE, 'utf8');
      existing = JSON.parse(raw || '[]');
    }

    existing.push({
      ...examData,
      savedAt: new Date().toISOString()
    });

    fs.writeFileSync(FALLBACK_FILE, JSON.stringify(existing, null, 2), 'utf8');
    console.log('[FallbackStore] Saved exam to fallback_exams.json');
  } catch (err) {
    console.error('[FallbackStore Error]', err.message);
  }
};

const getFallbackExams = () => {
  try {
    if (fs.existsSync(FALLBACK_FILE)) {
      const raw = fs.readFileSync(FALLBACK_FILE, 'utf8');
      return JSON.parse(raw || '[]');
    }
  } catch (err) {
    console.error('[FallbackStore Error]', err.message);
  }
  return [];
};

module.exports = {
  saveFallbackExam,
  getFallbackExams
};
