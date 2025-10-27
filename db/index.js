/**
 * 班级积分管理系统 - 数据层核心模块
 * 负责数据库初始化、应用目录管理和数据库连接
 */

// 导入核心模块
const path = require('path');       // 文件路径处理模块
const fs = require('fs');           // 文件系统模块
const Database = require('better-sqlite3'); // SQLite数据库驱动

/**
 * 获取应用数据目录路径
 * 遵循系统规范，在Windows系统中使用AppData/Roaming目录
 * @returns {string} 应用数据目录绝对路径
 */
function getAppDataDir() {
  // 确定系统AppData目录，优先使用环境变量APPDATA
  const root = process.env.APPDATA || 
    path.join(require('os').homedir(), 'AppData', 'Roaming');
  
  // 应用专属目录路径：%APPDATA%\ClassPoints
  const dir = path.join(root, 'ClassPoints');
  
  // 如果目录不存在则创建，支持递归创建父目录
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  
  return dir;
}

/**
 * 初始化并获取数据库连接实例
 * 首次运行时自动创建数据库文件和初始化表结构
 * @returns {Database} SQLite数据库连接实例
 */
function getDb() {
  // 获取应用数据目录
  const appDir = getAppDataDir();
  
  // 数据库文件路径
  const dbPath = path.join(appDir, 'classpoints.db');
  
  // 检查是否首次运行（数据库文件是否存在）
  const firstTime = !fs.existsSync(dbPath);
  
  // 创建数据库连接
  const db = new Database(dbPath);
  
  // 启用WAL（Write-Ahead Logging）模式，提高并发性能
  db.pragma('journal_mode = WAL');
  
  // 首次运行时初始化数据库 schema
  if (firstTime) {
    // 读取schema.sql文件内容
    const schema = fs.readFileSync(
      path.join(__dirname, 'schema.sql'), 
      'utf8'
    );
    
    // 执行schema脚本创建表结构
    db.exec(schema);
  }
  
  return db;
}

// 导出公共API
module.exports = { getDb, getAppDataDir };