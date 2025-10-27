const { getDb, getAppDataDir } = require('../db');
const fs = require('fs');
const path = require('path');

function listStudents() {
  const db = getDb();
  const stmt = db.prepare(`
    SELECT s.id, s.student_no, s.name, s.gender, s.contact_phone, s.parent_name,
           s.class_id, c.name AS class_name,
           COALESCE(pbs.sum_total, 0) AS score_total
    FROM student s
    LEFT JOIN class c ON c.id = s.class_id
    LEFT JOIN (
      SELECT student_id, SUM(score_total) AS sum_total
      FROM point_balance
      GROUP BY student_id
    ) pbs ON pbs.student_id = s.id
    WHERE COALESCE(s.status,'active') <> 'deleted'
    ORDER BY s.id DESC
  `);
  return stmt.all();
}

function ensureClassByName(name) {
  if (!name || !String(name).trim()) return null;
  const db = getDb();
  const find = db.prepare(`SELECT id FROM class WHERE name = ?`).get(String(name).trim());
  if (find) return find.id;
  const ins = db.prepare(`INSERT INTO class (name, created_at) VALUES (?, datetime('now'))`);
  const info = ins.run(String(name).trim());
  return info.lastInsertRowid;
}

function createStudent(payload) {
  const db = getDb();
  const class_id = payload.class_id || ensureClassByName(payload.class_name);
  const stmt = db.prepare(`
    INSERT INTO student (student_no, name, gender, class_id, contact_phone, parent_name)
    VALUES (@student_no, @name, @gender, @class_id, @contact_phone, @parent_name)
  `);
  const info = stmt.run({ ...payload, class_id });
  return { id: info.lastInsertRowid };
}

function updateStudent(id, payload) {
  const db = getDb();
  const class_id = payload.class_id || ensureClassByName(payload.class_name);
  const stmt = db.prepare(`
    UPDATE student
    SET student_no = @student_no,
        name = @name,
        gender = @gender,
        class_id = @class_id,
        contact_phone = @contact_phone,
        parent_name = @parent_name,
        updated_at = datetime('now')
    WHERE id = @id
  `);
  const info = stmt.run({ ...payload, id, class_id });
  return { ok: info.changes > 0 };
}

function deleteStudent(id) {
  // Soft delete to preserve FK relations
  const db = getDb();
  const stmt = db.prepare(`UPDATE student SET status='deleted', updated_at = datetime('now') WHERE id = ?`);
  const info = stmt.run(id);
  return { ok: info.changes > 0 };
}

function restoreStudent(id) {
  const db = getDb();
  const stmt = db.prepare(`UPDATE student SET status='active', updated_at = datetime('now') WHERE id = ?`);
  const info = stmt.run(id);
  return { ok: info.changes > 0 };
}

function hardDeleteStudent(id) {
  const db = getDb();
  const delTx = db.prepare(`DELETE FROM point_transaction WHERE student_id = ?`);
  const delBal = db.prepare(`DELETE FROM point_balance WHERE student_id = ?`);
  const delStu = db.prepare(`DELETE FROM student WHERE id = ?`);
  const tx = db.transaction(() => {
    delTx.run(id);
    delBal.run(id);
    delStu.run(id);
  });
  try { tx(); } catch (e) { return { ok: false, message: e.message }; }
  return { ok: true };
}

module.exports = { listStudents, createStudent, updateStudent, deleteStudent, restoreStudent, hardDeleteStudent };

function exportToCSV() {
  const rows = listStudents();
  const headers = ['id','student_no','name','gender','class_id','contact_phone','parent_name','score_total'];
  const csvLines = [headers.join(',')];
  rows.forEach(r => {
    const line = [headers.map(h => sanitizeCsv(r[h]))][0].join(',');
    csvLines.push(line);
  });
  const dir = path.join(getAppDataDir(), 'exports');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const ts = new Date().toISOString().replace(/[:T]/g, '-').slice(0,19);
  const file = path.join(dir, `students-${ts}.csv`);
  fs.writeFileSync(file, csvLines.join('\n'), 'utf8');
  return { ok: true, file };
}

function importFromCSV(filePath) {
  const db = getDb();
  const text = fs.readFileSync(filePath, 'utf8');
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length <= 1) return { ok: false, message: '文件为空' };
  const header = lines[0].split(',').map(s => s.trim());
  const required = ['student_no','name'];
  for (const f of required) if (!header.includes(f)) return { ok: false, message: `缺少列: ${f}` };
  const colIdx = Object.fromEntries(header.map((h,i)=>[h,i]));
  const insert = db.prepare(`INSERT INTO student (student_no, name, gender, class_id, contact_phone, parent_name)
    VALUES (@student_no, @name, @gender, @class_id, @contact_phone, @parent_name)`);
  const tx = db.transaction((payloads) => {
    for (const p of payloads) insert.run(p);
  });
  const payloads = [];
  for (let i=1;i<lines.length;i++) {
    const parts = lines[i].split(',');
    if (parts.length === 0) continue;
    const payload = {
      student_no: parts[colIdx['student_no']]?.trim() || null,
      name: parts[colIdx['name']]?.trim() || '',
      gender: parts[colIdx['gender']]?.trim() || null,
      class_id: parseInt(parts[colIdx['class_id']]||'') || null,
      contact_phone: parts[colIdx['contact_phone']]?.trim() || null,
      parent_name: parts[colIdx['parent_name']]?.trim() || null,
    };
    if (!payload.name) continue;
    payloads.push(payload);
  }
  try {
    tx(payloads);
  } catch (e) {
    return { ok: false, message: e.message };
  }
  return { ok: true, count: payloads.length };
}

function sanitizeCsv(val) {
  if (val === null || val === undefined) return '';
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

module.exports.exportToCSV = exportToCSV;
module.exports.importFromCSV = importFromCSV;

function generateTemplateCSV() {
  const headers = ['student_no','name','gender','class_id','contact_phone','parent_name'];
  const example = ['20240001','张三','男','1','13800000000','张先生'];
  const csv = headers.join(',') + '\n' + example.join(',') + '\n';
  const dir = path.join(getAppDataDir(), 'exports');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'students-template.csv');
  fs.writeFileSync(file, csv, 'utf8');
  return { ok: true, file };
}

module.exports.generateTemplateCSV = generateTemplateCSV;

// Return CSV content for Save dialog usage
function getTemplateCSVContent() {
  const headers = ['student_no','name','gender','class_id','contact_phone','parent_name'];
  const example = ['20240001','张三','男','1','13800000000','张先生'];
  const csv = headers.join(',') + '\n' + example.join(',') + '\n';
  return csv;
}

module.exports.getTemplateCSVContent = getTemplateCSVContent;

function getStudentsCSVContent() {
  const rows = listStudents();
  const headers = ['id','student_no','name','gender','class_id','contact_phone','parent_name','score_total'];
  const lines = [headers.join(',')];
  rows.forEach(r => lines.push(headers.map(h => sanitizeCsv(r[h])).join(',')));
  return lines.join('\n');
}

module.exports.getStudentsCSVContent = getStudentsCSVContent;


