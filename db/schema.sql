/**
 * 班级积分管理系统 - 数据库 schema 定义
 * 包含系统所有表结构、关系和索引定义
 */

-- 启用WAL模式，提高并发性能和数据安全性
PRAGMA journal_mode=WAL;

-- 启用外键约束，确保数据完整性
PRAGMA foreign_keys=ON;

-- ========================= 学期管理表 =========================
/**
 * 学期信息表
 * 存储学年学期信息，支持多学期数据隔离
 */
CREATE TABLE IF NOT EXISTS term (
  id INTEGER PRIMARY KEY AUTOINCREMENT,  -- 学期ID，自增主键
  name TEXT NOT NULL,                     -- 学期名称（如"2023-2024学年第一学期"）
  start_date TEXT NOT NULL,               -- 学期开始日期（ISO格式）
  end_date TEXT NOT NULL,                 -- 学期结束日期（ISO格式）
  is_active INTEGER DEFAULT 1             -- 是否当前活跃学期（1:活跃，0:历史）
);

-- ========================= 班级信息表 =========================
/**
 * 班级信息表
 * 存储班级基本信息，关联到特定学期
 */
CREATE TABLE IF NOT EXISTS class (
  id INTEGER PRIMARY KEY AUTOINCREMENT,  -- 班级ID，自增主键
  name TEXT NOT NULL,                     -- 班级名称（如"初一(1)班"）
  grade TEXT,                             -- 年级（如"初一"、"初二"）
  teacher_id INTEGER,                     -- 班主任ID（预留字段）
  term_id INTEGER,                        -- 关联学期ID
  created_at TEXT DEFAULT (datetime('now')), -- 创建时间
  FOREIGN KEY(term_id) REFERENCES term(id) -- 外键关联学期表
);

-- ========================= 学生信息表 =========================
/**
 * 学生信息表
 * 存储学生基本信息，关联到特定班级
 */
CREATE TABLE IF NOT EXISTS student (
  id INTEGER PRIMARY KEY AUTOINCREMENT,  -- 学生ID，自增主键
  student_no TEXT UNIQUE,                 -- 学号（唯一标识）
  name TEXT NOT NULL,                     -- 学生姓名
  gender TEXT,                            -- 性别（男/女）
  class_id INTEGER,                       -- 关联班级ID
  contact_phone TEXT,                     -- 联系电话
  parent_name TEXT,                       -- 家长姓名
  status TEXT DEFAULT 'active',           -- 状态（active:正常, inactive:已离校）
  created_at TEXT DEFAULT (datetime('now')), -- 创建时间
  updated_at TEXT DEFAULT (datetime('now')), -- 更新时间
  FOREIGN KEY(class_id) REFERENCES class(id) -- 外键关联班级表
);

-- ========================= 积分规则表 =========================
/**
 * 积分规则表
 * 定义积分变动的规则模板
 */
CREATE TABLE IF NOT EXISTS point_rule (
  id INTEGER PRIMARY KEY AUTOINCREMENT,  -- 规则ID，自增主键
  name TEXT NOT NULL,                     -- 规则名称（如"作业完成"、"课堂表现"）
  default_score INTEGER DEFAULT 1,        -- 默认分值
  category TEXT,                          -- 规则分类（如"学习表现"、"纪律卫生"）
  is_active INTEGER DEFAULT 1,            -- 是否启用（1:启用，0:禁用）
  created_by TEXT,                        -- 创建人（预留字段）
  created_at TEXT DEFAULT (datetime('now')) -- 创建时间
);

-- ========================= 积分交易表 =========================
/**
 * 积分交易记录表
 * 记录所有学生的积分变动明细
 */
CREATE TABLE IF NOT EXISTS point_transaction (
  id INTEGER PRIMARY KEY AUTOINCREMENT,  -- 交易ID，自增主键
  student_id INTEGER NOT NULL,            -- 学生ID，关联学生表
  rule_id INTEGER,                        -- 规则ID，关联积分规则表（可为空）
  score_delta INTEGER NOT NULL,           -- 积分变动值（正数为加，负数为减）
  reason_text TEXT,                       -- 变动事由描述
  occurred_at TEXT NOT NULL,              -- 发生时间（精确到秒）
  created_at TEXT DEFAULT (datetime('now')), -- 记录创建时间
  term_id INTEGER,                        -- 关联学期ID
  attachment_url TEXT,                    -- 附件URL（预留，如图片证据）
  -- 外键约束
  FOREIGN KEY(student_id) REFERENCES student(id),
  FOREIGN KEY(rule_id) REFERENCES point_rule(id),
  FOREIGN KEY(term_id) REFERENCES term(id)
);

-- 创建索引提升查询性能
CREATE INDEX IF NOT EXISTS idx_tx_student_time ON point_transaction(student_id, occurred_at); -- 按学生和时间查询
CREATE INDEX IF NOT EXISTS idx_tx_term ON point_transaction(term_id); -- 按学期查询

-- ========================= 积分余额表 =========================
/**
 * 积分余额表
 * 存储学生当前积分总额，优化查询性能
 */
CREATE TABLE IF NOT EXISTS point_balance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,  -- 记录ID，自增主键
  student_id INTEGER NOT NULL,            -- 学生ID，关联学生表
  term_id INTEGER,                        -- 学期ID，支持按学期统计
  score_total INTEGER DEFAULT 0,          -- 积分总额
  updated_at TEXT DEFAULT (datetime('now')), -- 最后更新时间
  UNIQUE(student_id, term_id),            -- 复合唯一约束：一个学生在一个学期只有一条记录
  -- 外键约束
  FOREIGN KEY(student_id) REFERENCES student(id),
  FOREIGN KEY(term_id) REFERENCES term(id)
);

-- ========================= 操作日志表 =========================
/**
 * 系统操作日志表
 * 记录系统关键操作，用于审计和问题排查
 */
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,  -- 日志ID，自增主键
  user_id TEXT,                           -- 操作用户ID（预留字段）
  action TEXT NOT NULL,                   -- 操作类型（如"create_student"、"update_point"）
  target_type TEXT,                       -- 操作对象类型（如"student"、"transaction"）
  target_id TEXT,                         -- 操作对象ID
  payload_snapshot TEXT,                  -- 操作数据快照（JSON格式）
  ip TEXT,                                -- 操作IP地址
  created_at TEXT DEFAULT (datetime('now')) -- 操作时间
);