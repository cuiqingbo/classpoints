/**
 * 班级积分管理系统 - 备份功能模块
 * 负责数据库文件的安全备份、校验和存储管理
 */

// 导入核心模块
const fs = require('fs');           // 文件系统操作
const path = require('path');       // 路径处理
const crypto = require('crypto');   // 加密模块，用于生成文件校验和
const { getAppDataDir } = require('../db'); // 获取应用数据目录

/**
 * 确保目录存在，不存在则创建
 * @param {string} p - 目录路径
 */
function ensureDir(p) {
  if (!fs.existsSync(p)) {
    // 递归创建目录（包括父目录）
    fs.mkdirSync(p, { recursive: true });
  }
}

/**
 * 执行数据库备份操作
 * 1. 定位数据库文件
 * 2. 创建备份目录
 * 3. 生成带时间戳的备份文件名
 * 4. 复制数据库文件
 * 5. 计算文件SHA-256校验和
 * @returns {Object} 备份结果，包含备份文件路径和校验和
 */
function makeBackup() {
  // 获取应用数据目录（通常在%APPDATA%\ClassPoints）
  const appDir = getAppDataDir();
  
  // 数据库文件路径
  const dbPath = path.join(appDir, 'classpoints.db');
  
  // 备份文件存储目录
  const backupsDir = path.join(appDir, 'backups');
  
  // 确保备份目录存在
  ensureDir(backupsDir);
  
  // 生成带时间戳的备份文件名（格式：classpoints-YYYY-MM-DD-HH-mm-ss.bak）
  const ts = new Date()
    .toISOString()
    .replace(/[:T]/g, '-')  // 替换不允许的文件名字符
    .slice(0, 19);          // 截取到秒级精度
  const dest = path.join(backupsDir, `classpoints-${ts}.bak`);
  
  // 同步复制数据库文件
  fs.copyFileSync(dbPath, dest);
  
  // 计算备份文件的SHA-256校验和，用于数据完整性验证
  const hash = crypto
    .createHash('sha256')
    .update(fs.readFileSync(dest))
    .digest('hex');
  
  // 返回备份结果
  return { ok: true, file: dest, sha256: hash };
}

// 导出备份函数
module.exports = { makeBackup };