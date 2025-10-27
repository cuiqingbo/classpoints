const { getDb } = require('../db');

function addTransaction({ student_id, rule_id = null, score_delta, reason_text = '', occurred_at = new Date().toISOString(), term_id = null }) {
  const db = getDb();
  const insertTx = db.prepare(`
    INSERT INTO point_transaction (student_id, rule_id, score_delta, reason_text, occurred_at, term_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const upsertBalance = db.prepare(`
    INSERT INTO point_balance (student_id, term_id, score_total)
    VALUES (?, ?, ?)
    ON CONFLICT(student_id, term_id) DO UPDATE SET score_total = score_total + excluded.score_total,
                                                 updated_at = datetime('now')
  `);
  const tx = db.transaction(() => {
    insertTx.run(student_id, rule_id, score_delta, reason_text, occurred_at, term_id);
    upsertBalance.run(student_id, term_id, score_delta);
  });
  tx();
  return { ok: true };
}

function listTransactions({ student_id = null, from = null, to = null } = {}) {
  const db = getDb();
  const where = [];
  const params = {};
  if (student_id) { where.push('t.student_id = @student_id'); params.student_id = student_id; }
  if (from) { where.push('t.occurred_at >= @from'); params.from = from; }
  if (to) { where.push('t.occurred_at <= @to'); params.to = to; }
  const sql = `
    SELECT t.id, t.student_id, s.name as student_name, t.score_delta, t.reason_text, t.occurred_at
    FROM point_transaction t
    JOIN student s ON s.id = t.student_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY t.occurred_at DESC, t.id DESC
    LIMIT 500
  `;
  return getDb().prepare(sql).all(params);
}

function exportTransactionsCSV({ student_id = null, from = null, to = null } = {}) {
  const rows = listTransactions({ student_id, from, to });
  const headers = ['id','student_id','student_name','score_delta','reason_text','operator_id','occurred_at'];
  const csv = [headers.join(',')].concat(rows.map(r => headers.map(h => sanitizeCsv(r[h])).join(','))).join('\n');
  const fs = require('fs');
  const path = require('path');
  const { getAppDataDir } = require('../db');
  const dir = path.join(getAppDataDir(), 'exports');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const ts = new Date().toISOString().replace(/[:T]/g, '-').slice(0,19);
  const file = path.join(dir, `transactions-${ts}.csv`);
  fs.writeFileSync(file, csv, 'utf8');
  return { ok: true, file };
}

function sanitizeCsv(val) {
  if (val === null || val === undefined) return '';
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

module.exports = { addTransaction, listTransactions, exportTransactionsCSV };


