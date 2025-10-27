/**
 * 班级积分管理系统 - 学生管理模块
 * 负责学生信息的CRUD操作、班级自动创建、数据导入导出等功能
 */

// 导入核心模块
const { getDb, getAppDataDir } = require('../db'); // 数据库连接和应用目录
const fs = require('fs');                         // 文件系统操作
const path = require('path');                     // 路径处理

// ========================= 学生信息查询 =========================
/**
 * 获取学生列表，包含班级信息和积分总额
 * @returns {Array} 学生对象数组，包含积分统计信息
 */
function listStudents() {
  const db = getDb();
  
  // 准备查询语句，关联班级表和积分余额表
  const stmt = db.prepare(`
    SELECT s.id, s.student_no, s.name, s.gender, s.contact_phone, s.parent_name,
           s.class_id, c.name AS class_name,
           COALESCE(pbs.sum_total, 0) AS score_total  // 若无积分记录则显示0
    FROM student s
    LEFT JOIN class c ON c.id = s.class_id           // 关联班级表获取班级名称
    LEFT JOIN (
      SELECT student_id, SUM(score_total) AS sum_total
      FROM point_balance
      GROUP BY student_id                            // 按学生ID汇总积分
    ) pbs ON pbs.student_id = s.id                   // 关联积分余额表
    WHERE COALESCE(s.status,'active') <> 'deleted'   // 排除已删除学生
    ORDER BY s.id DESC                               // 按ID倒序排列
  `);
  
  return stmt.all();
}

// ========================= 班级管理辅助函数 =========================
/**
 * 按班级名称确保班级存在，不存在则自动创建
 * @param {string} name - 班级名称
 * @returns {number|null} 班级ID，若名称为空则返回null
 */
function ensureClassByName(name) {
  if (!name || !String(name).trim()) return null;
  
  const db = getDb();
  
  // 尝试查询班级
  const find = db.prepare(`SELECT id FROM class WHERE name = ?`).get(String(name).trim());
  if (find) return find.id;
  
  // 班级不存在则创建
  const ins = db.prepare(`INSERT INTO class (name, created_at) VALUES (?, datetime('now'))`);
  const info = ins.run(String(name).trim());
  
  return info.lastInsertRowid;
}

// ========================= 学生信息操作 =========================
/**
 * 创建新学生
 * @param {Object} payload - 学生信息
 * @param {string} payload.student_no - 学号
 * @param {string} payload.name - 姓名
 * @param {string} [payload.gender] - 性别
 * @param {number} [payload.class_id] - 班级ID
 * @param {string} [payload.class_name] - 班级名称（用于自动创建班级）
 * @param {string} [payload.contact_phone] - 联系电话
 * @param {string} [payload.parent_name] - 家长姓名
 * @returns {Object} 创建结果，包含学生ID
 */
function createStudent(payload) {
  const db = getDb();
  
  // 确保班级存在（优先使用class_id，其次按class_name自动创建）
  const class_id = payload.class_id || ensureClassByName(payload.class_name);
  
  // 准备插入语句
  const stmt = db.prepare(`
    INSERT INTO student (student_no, name, gender, class_id, contact_phone, parent_name)
    VALUES (@student_no, @name, @gender, @class_id, @contact_phone, @parent_name)
  `);
  
  // 执行插入并返回新学生ID
  const info = stmt.run({ ...payload, class_id });
  return { id: info.lastInsertRowid };
}

/**
 * 更新学生信息
 * @param {number} id - 学生ID
 * @param {Object} payload - 更新的学生信息（同createStudent）
 * @returns {Object} 更新结果
 */
function updateStudent(id, payload) {
  const db = getDb();
  
  // 确保班级存在
  const class_id = payload.class_id || ensureClassByName(payload.class_name);
  
  // 准备更新语句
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
  
  // 执行更新并返回结果
  const info = stmt.run({ ...payload, class_id, id });
  return { ok: info.changes > 0 };
}

/**
 * 软删除学生（标记为deleted状态）
 * @param {number} id - 学生ID
 * @returns {Object} 删除结果
 */
function deleteStudent(id) {
  const db = getDb();
  
  // 软删除：仅更新状态，保留数据
  const stmt = db.prepare(`UPDATE student SET status='deleted', updated_at = datetime('now') WHERE id = ?`);
  const info = stmt.run(id);
  
  return { ok: info.changes > 0 };
}

/**
 * 恢复已删除学生
 * @param {number} id - 学生ID
 * @returns {Object} 恢复结果
 */
function restoreStudent(id) {
  const db = getDb();
  
  // 将状态恢复为active
  const stmt = db.prepare(`UPDATE student SET status='active', updated_at = datetime('now') WHERE id = ?`);
  const info = stmt.run(id);
  
  return { ok: info.changes > 0 };
}

/**
 * 硬删除学生（彻底删除记录）
 * @param {number} id - 学生ID
 * @returns {Object} 删除结果
 */
function hardDeleteStudent(id) {
  const db = getDb();
  
  // 准备删除相关表记录的语句
  const delTx = db.prepare(`DELETE FROM point_transaction WHERE student_id = ?`);
  const delBal = db.prepare(`DELETE FROM point_balance WHERE student_id = ?`);
  const delStu = db.prepare(`DELETE FROM student WHERE id = ?`);
  
  // 使用事务确保数据一致性
  const tx = db.transaction(() => {
    delTx.run(id);  // 删除积分交易记录
    delBal.run(id); // 删除积分余额记录
    delStu.run(id); // 删除学生记录
  });
  
  try {
    tx();
    return { ok: true };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

// ========================= 数据导入导出 =========================
/**
 * 导出学生数据为CSV文件
 * @returns {Object} 导出结果，包含文件路径
 */
function exportToCSV() {
  // 获取学生列表
  const rows = listStudents();
  
  // CSV文件头
  const headers = ['id','student_no','name','gender','class_id','contact_phone','parent_name','score_total'];
  
  // 构建CSV内容
  const csvLines = [headers.join(',')];
  rows.forEach(r => {
    const line = headers.map(h => sanitizeCsv(r[h])).join(',');
    csvLines.push(line);
  });
  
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
  const file = path.join(dir, `students-${ts}.csv`);
  
  // 写入CSV文件
  fs.writeFileSync(file, csvLines.join('\n'), 'utf8');
  
  return { ok: true, file };
}

/**
 * 从CSV文件导入学生数据
 * @param {string} filePath - CSV文件路径
 * @returns {Object} 导入结果，包含成功导入数量
 */
function importFromCSV(filePath) {
  const db = getDb();
  
  // 读取CSV文件内容
  const text = fs.readFileSync(filePath, 'utf8');
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  
  // 验证文件不为空
  if (lines.length <= 1) return { ok: false, message: '文件为空' };
  
  // 解析CSV头部
  const header = lines[0].split(',').map(s => s.trim());
  const required = ['student_no','name'];
  
  // 验证必填列
  for (const f of required) {
    if (!header.includes(f)) return { ok: false, message: `缺少列: ${f}` };
  }
  
  // 构建列索引映射
  const colIdx = Object.fromEntries(header.map((h, i) => [h, i]));
  
  // 准备插入语句
  const insert = db.prepare(`
    INSERT INTO student (student_no, name, gender, class_id, contact_phone, parent_name)
    VALUES (@student_no, @name, @gender, @class_id, @contact_phone, @parent_name)
  `);
  
  // 事务批量插入
  const tx = db.transaction((payloads) => {
    for (const p of payloads) insert.run(p);
  });
  
  // 解析CSV数据行
  const payloads = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(',');
    if (parts.length === 0) continue;
    
    // 构建学生数据对象
    const payload = {
      student_no: parts[colIdx['student_no']]?.trim() || null,
      name: parts[colIdx['name']]?.trim() || '',
      gender: parts[colIdx['gender']]?.trim() || null,
      class_id: parseInt(parts[colIdx['class_id']]||'') || null,
      contact_phone: parts[colIdx['contact_phone']]?.trim() || null,
      parent_name: parts[colIdx['parent_name']]?.trim() || null,
    };
    
    // 跳过无效数据
    if (!payload.name) continue;
    
    payloads.push(payload);
  }
  
  try {
    tx(payloads);
    return { ok: true, count: payloads.length };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

/**
 * 生成学生数据导入模板CSV文件
 * @returns {Object} 生成结果，包含文件路径
 */
function generateTemplateCSV() {
  // 模板头部和示例数据
  const headers = ['student_no','name','gender','class_id','contact_phone','parent_name'];
  const example = ['20240001','张三','男','1','13800000000','张先生'];
  const csv = headers.join(',') + '\n' + example.join(',') + '\n';
  
  // 确保导出目录存在
  const dir = path.join(getAppDataDir(), 'exports');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  
  // 生成模板文件
  const file = path.join(dir, 'students-template.csv');
  fs.writeFileSync(file, csv, 'utf8');
  
  return { ok: true, file };
}

/**
 * 获取学生数据导入模板CSV内容
 * @returns {string} CSV格式的模板内容
 */
function getTemplateCSVContent() {
  const headers = ['student_no','name','gender','class_id','contact_phone','parent_name'];
  const example = ['20240001','张三','男','1','13800000000','张先生'];
  return headers.join(',') + '\n' + example.join(',') + '\n';
}

/**
 * 获取学生数据CSV内容（用于导出）
 * @returns {string} CSV格式的学生数据
 */
function getStudentsCSVContent() {
  const rows = listStudents();
  const headers = ['id','student_no','name','gender','class_id','contact_phone','parent_name','score_total'];
  const lines = [headers.join(',')];
  rows.forEach(r => lines.push(headers.map(h => sanitizeCsv(r[h])).join(',')));
  return lines.join('\n');
}

/**
 * CSV字段特殊字符处理
 * @param {*} val - 待处理的值
 * @returns {string} 处理后的CSV字段值
 */
function sanitizeCsv(val) {
  if (val === null || val === undefined) return '';
  
  const s = String(val);
  
  // 对包含特殊字符的字段添加引号包裹
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  
  return s;
}

// 导出模块函数
module.exports = {
  listStudents,
  createStudent,
  updateStudent,
  deleteStudent,
  restoreStudent,
  hardDeleteStudent,
  exportToCSV,
  importFromCSV,
  generateTemplateCSV,
  getTemplateCSVContent,
  getStudentsCSVContent
};