// Quiz import: CSV (Excel / Google Sheets export) or JSON.
//
// CSV columns (header row required, order doesn't matter):
//   question, a, b, c, d, answer, level, category, time
//   • answer: A/B/C/D, 1-4, or the exact option text
//   • level:  all | kid | adult   (optional, default all)
//   • time:   seconds to answer   (optional)
//   • c and d may be left blank for true/false style questions

export function parseCSV(text) {
  const rows = [];
  let row = [], field = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',' || ch === ';' && !text.includes(',')) { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += ch;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const ALIASES = {
  question: ['question', 'q', 'questions'],
  a: ['a', 'option a', 'option_a', 'answer a', 'choice a', 'option1', 'option 1'],
  b: ['b', 'option b', 'option_b', 'answer b', 'choice b', 'option2', 'option 2'],
  c: ['c', 'option c', 'option_c', 'answer c', 'choice c', 'option3', 'option 3'],
  d: ['d', 'option d', 'option_d', 'answer d', 'choice d', 'option4', 'option 4'],
  answer: ['answer', 'correct', 'correct answer', 'correct_answer', 'right answer'],
  level: ['level', 'difficulty', 'for', 'audience'],
  category: ['category', 'round', 'topic'],
  time: ['time', 'seconds', 'timer', 'time limit'],
};

function normaliseQuestion(raw, i) {
  const options = (raw.options || [raw.a, raw.b, raw.c, raw.d]).map((o) => (o == null ? '' : String(o).trim())).filter(Boolean);
  const question = String(raw.question || raw.q || '').trim();
  if (!question) throw new Error(`Row ${i + 1}: missing question text`);
  if (options.length < 2) throw new Error(`Row ${i + 1}: needs at least two options`);
  let ans = raw.answer;
  let idx = -1;
  if (typeof ans === 'number') idx = ans; // JSON: numeric answers are 0-based indexes
  else {
    const a = String(ans ?? '').trim();
    if (/^[A-Da-d]$/.test(a)) idx = a.toUpperCase().charCodeAt(0) - 65;
    else if (/^[1-4]$/.test(a)) idx = Number(a) - 1;
    else idx = options.findIndex((o) => o.toLowerCase() === a.toLowerCase());
  }
  if (idx < 0 || idx >= options.length) throw new Error(`Row ${i + 1}: can't work out the correct answer ("${ans}")`);
  const level = String(raw.level || 'all').trim().toLowerCase() || 'all';
  return {
    q: question, options: Object.fromEntries(options.map((o, k) => [k, o])), answer: idx,
    level: ['kid', 'kids', 'junior'].includes(level) ? 'kid' : ['adult', 'adults', 'senior'].includes(level) ? 'adult' : 'all',
    category: raw.category ? String(raw.category).trim() : null,
    time: raw.time ? Number(raw.time) || null : null,
  };
}

export function importQuiz(text, filename = 'Quiz') {
  const title = filename.replace(/\.(csv|json|txt)$/i, '').replace(/[-_]+/g, ' ').trim() || 'Quiz';
  const trimmed = text.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const data = JSON.parse(trimmed);
    const list = Array.isArray(data) ? data : data.questions;
    if (!Array.isArray(list) || !list.length) throw new Error('No questions found in JSON');
    return { title: data.title || title, questions: list.map(normaliseQuestion) };
  }
  const rows = parseCSV(text);
  if (rows.length < 2) throw new Error('The file needs a header row and at least one question');
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = {};
  for (const [k, names] of Object.entries(ALIASES)) col[k] = header.findIndex((h) => names.includes(h));
  if (col.question < 0) throw new Error('Missing a "question" column');
  if (col.answer < 0) throw new Error('Missing an "answer" column');
  const questions = rows.slice(1).map((r, i) => {
    const g = (k) => (col[k] >= 0 ? r[col[k]] : '');
    return normaliseQuestion({ question: g('question'), a: g('a'), b: g('b'), c: g('c'), d: g('d'), answer: g('answer'), level: g('level'), category: g('category'), time: g('time') }, i + 1);
  });
  return { title, questions };
}

export const optionList = (q) => (Array.isArray(q.options) ? q.options : Object.values(q.options || {}));
