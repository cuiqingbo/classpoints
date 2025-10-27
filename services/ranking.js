const { getDb } = require('../db');

function getRanking({ from = null, to = null } = {}) {
  const db = getDb();
  const where = [];
  const params = {};
  if (from) { where.push('t.occurred_at >= @from'); params.from = from; }
  if (to) { where.push('t.occurred_at <= @to'); params.to = to; }
  const sql = `
    SELECT s.id as student_id, s.name as student_name, COALESCE(SUM(t.score_delta), 0) as total
    FROM student s
    LEFT JOIN point_transaction t ON t.student_id = s.id
      ${where.length ? 'AND ' + where.join(' AND ') : ''}
    GROUP BY s.id, s.name
    ORDER BY total DESC, student_name ASC
    LIMIT 100
  `;
  return db.prepare(sql).all(params);
}

module.exports = { getRanking };

