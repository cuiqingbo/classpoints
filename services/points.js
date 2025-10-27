/**
 * 班级积分管理系统 - 积分管理模块
 * 负责积分交易记录、余额更新和积分数据导出功能
 */

// 导入数据库连接
const { getDb } = require('../db');

/**
 * 添加积分交易记录并更新余额
 * 采用事务确保数据一致性，同时更新交易表和余额表
 * @param {Object} params - 交易参数
 * @param {number} params.student_id - 学生ID
 * @param {number|null} [params.rule_id=null] - 积分规则ID（可选）
 * @param {number} params.score_delta - 积分变动值（正数为加，负数为减）
 * @param {string} [params.reason_text=''] - 变动事由（可选）
 * @param {string} [params.occurred_at=new Date().toISOString()] - 发生时间（可选）
 * @param {number|null} [params.term_id=null] - 学期ID（可选）
 * @returns {Object} 操作结果
 */
function addTransaction({ 
  student_id, 
  rule_id = null, 
  score_delta, 
  reason_text = '', 
  occurred_at = new Date().toISOString(), 
  term_id = null 
}) {
  const db = getDb();
  
  // 准备插入积分交易记录的SQL语句
  const insertTx = db.prepare(`
    INSERT INTO point_transaction (student_id, rule_id, score_delta, reason_text, occurred_at, term_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  
  // 准备更新或插入积分余额的SQL语句
  // 使用UPSERT语法：不存在则插入，存在则更新
  const upsertBalance = db.prepare(`
    INSERT INTO point_balance (student_id, term_id, score_total)
    VALUES (?, ?, ?)
    ON CONFLICT(student_id, term_id) DO UPDATE SET 
      score_total = score_total + excluded.score_total,
      updated_at = datetime('now')
  `);
  
  // 使用数据库事务确保操作原子性
  const tx = db.transaction(() => {
    // 插入交易记录
    insertTx.run(student_id, rule_id, score_delta, reason_text, occurred_at, term_id);
    
    // 更新或插入余额记录
    upsertBalance.run(student_id, term_id, score_delta);
  });
  
  // 执行事务
  tx();
  
  return { ok: true };
}

/**
 * 查询积分交易记录
 * 支持按学生ID、时间范围筛选，并返回关联的学生信息
 * @param {Object} [params={}] - 查询参数
 * @param {number|null} [params.student_id=null] - 学生ID（可选）
 * @param {string|null} [params.from=null] - 开始时间（可选）
 * @param {string|null} [params.to=null] - 结束时间（可选）
 * @returns {Array} 交易记录数组
 */
function listTransactions({ student_id = null, from = null, to = null } = {}) {
  const db = getDb();
  const where = [];
  const params = {};
  
  // 构建查询条件
  if (student_id) { 
    where.push('t.student_id = @student_id'); 
    params.student_id = student_id; 
  }
  if (from) { 
    where.push('t.occurred_at >= @from'); 
    params.from = from; 
  }
  if (to) { 
    where.push('t.occurred_at <= @to'); 
    params.to = to; 
  }
  
  // 构建查询SQL
  const sql = `
    SELECT t.id, t.student_id, s.name as student_name, t.score_delta, t.reason_text, t.occurred_at
    FROM point_transaction t
    JOIN student s ON s.id = t.student_id  // 关联学生表获取姓名
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY t.occurred_at DESC, t.id DESC  // 按时间倒序排列
    LIMIT 500  // 限制最大返回记录数
  `;
  
  // 执行查询并返回结果
  return getDb().prepare(sql).all(params);
}

/**
 * 导出积分交易记录为CSV文件
 * 先查询符合条件的记录，再转换为CSV格式并保存到文件
 * @param {Object} [params={}] - 导出参数（同listTransactions）
 * @returns {Object} 导出结果，包含文件路径
 */
function exportTransactionsCSV({ student_id = null, from = null, to = null } = {}) {
  // 查询交易记录
  const rows = listTransactions({ student_id, from, to });
  
  // CSV文件头
  const headers = ['id','student_id','student_name','score_delta','reason_text','operator_id','occurred_at'];
  
  // 转换数据为CSV格式
  const csv = [
    headers.join(',')  // 表头行
  ].concat(
    // 数据行，使用sanitizeCsv处理特殊字符
    rows.map(r => headers.map(h => sanitizeCsv(r[h])).join(','))
  ).join('\n');
  
  // 准备文件系统模块和路径
  const fs = require('fs');
  const path = require('path');
  const { getAppDataDir } = require('../db');
  
  // 确保导出目录存在
  const dir = path.join(getAppDataDir(), 'exports');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  
  // 生成带时间戳的文件名
  const ts = new Date()
    .toISOString()
    .replace(/[:T]/g, '-')  // 替换不允许的文件名字符
    .slice(0, 19);          // 截取到秒级精度
  const file = path.join(dir, `transactions-${ts}.csv`);
  
  // 写入CSV文件
  fs.writeFileSync(file, csv, 'utf8');
  
  return { ok: true, file };
}

/**
 * CSV字段特殊字符处理
 * 对包含逗号、引号或换行符的字段添加引号包裹
 * @param {*} val - 待处理的值
 * @returns {string} 处理后的CSV字段值
 */
function sanitizeCsv(val) {
  if (val === null || val === undefined) return '';
  
  const s = String(val);
  
  // 如果包含特殊字符，用双引号包裹并转义内部双引号
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  
  return s;
}

// 导出模块函数
module.exports = { addTransaction, listTransactions, exportTransactionsCSV };