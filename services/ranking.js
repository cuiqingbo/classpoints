/**
 * 班级积分管理系统 - 积分排名模块
 * 负责计算和获取学生积分排名数据
 */

// 导入数据库连接
const { getDb } = require('../db');

/**
 * 获取学生积分排名
 * 按时间范围统计学生积分总和并排序
 * @param {Object} [params={}] - 查询参数
 * @param {string|null} [params.from=null] - 开始时间（可选）
 * @param {string|null} [params.to=null] - 结束时间（可选）
 * @returns {Array} 排名数据数组，包含student_id, student_name和total字段
 */
function getRanking({ from = null, to = null } = {}) {
  const db = getDb();
  const where = [];
  const params = {};
  
  // 构建时间范围查询条件
  if (from) { 
    where.push('t.occurred_at >= @from'); 
    params.from = from; 
  }
  if (to) { 
    where.push('t.occurred_at <= @to'); 
    params.to = to; 
  }
  
  // 构建排名查询SQL
  const sql = `
    SELECT 
      s.id as student_id, 
      s.name as student_name, 
      COALESCE(SUM(t.score_delta), 0) as total  -- 计算总积分，无记录时返回0
    FROM student s
    LEFT JOIN point_transaction t ON t.student_id = s.id
      ${where.length ? 'AND ' + where.join(' AND ') : ''}  -- 应用时间范围条件
    GROUP BY s.id, s.name  -- 按学生分组
    ORDER BY total DESC, student_name ASC  -- 按积分降序，姓名升序排列
    LIMIT 100  -- 限制最大返回记录数
  `;
  
  // 执行查询并返回结果
  return db.prepare(sql).all(params);
}

// 导出模块函数
module.exports = { getRanking };