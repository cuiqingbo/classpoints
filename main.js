/**
 * 班级积分管理系统 - Electron主进程
 * 负责应用生命周期管理、窗口创建和IPC通信处理
 */

// 导入Electron核心模块
const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');
const { dialog } = require('electron');

// 导入业务服务模块
const { 
  listStudents, createStudent, exportToCSV, importFromCSV, 
  generateTemplateCSV, getTemplateCSVContent, updateStudent, 
  deleteStudent, getStudentsCSVContent, restoreStudent, hardDeleteStudent 
} = require('./services/students');

const { addTransaction, listTransactions, exportTransactionsCSV } = require('./services/points');
const { makeBackup } = require('./services/backup');
const { getRanking } = require('./services/ranking');

// 主窗口实例
let mainWindow = null;

/**
 * 创建应用主窗口
 * 配置窗口尺寸、WebPreferences和加载页面
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,                  // 窗口宽度
    height: 800,                  // 窗口高度
    minWidth: 1000,               // 最小宽度
    minHeight: 700,               // 最小高度
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'), // 预加载脚本
      contextIsolation: true,     // 启用上下文隔离（安全措施）
      nodeIntegration: false,     // 禁用节点集成（安全措施）
    },
    show: false                   // 先不显示窗口，等待ready-to-show事件
  });

  // 窗口准备就绪后显示
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // 加载应用首页
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // 窗口关闭时清理引用
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // 取消应用菜单（简化界面）
  Menu.setApplicationMenu(null);
}

/**
 * 应用生命周期管理
 * 初始化应用并创建主窗口
 */
app.whenReady().then(() => {
  createWindow();

  // 激活应用时（macOS）如果没有窗口则创建新窗口
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// 所有窗口关闭时退出应用（Windows和Linux）
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// ========================= IPC通信处理 =========================

/**
 * 基础通信测试接口
 * @returns {Object} 包含时间戳的响应对象
 */
ipcMain.handle('app/ping', async () => {
  return { ok: true, ts: Date.now() };
});

// -------------------------- 学生管理接口 --------------------------

/**
 * 获取学生列表
 * @returns {Array} 学生对象数组
 */
ipcMain.handle('students/list', async () => {
  return listStudents();
});

/**
 * 创建新学生
 * @param {Object} payload - 学生信息
 * @returns {Object} 创建结果
 */
ipcMain.handle('students/create', async (_e, payload) => {
  return createStudent(payload);
});

/**
 * 更新学生信息
 * @param {number} id - 学生ID
 * @param {Object} payload - 更新的学生信息
 * @returns {Object} 更新结果
 */
ipcMain.handle('students/update', async (_e, { id, payload }) => {
  return updateStudent(id, payload);
});

/**
 * 软删除学生（标记为非活跃）
 * @param {number} id - 学生ID
 * @returns {Object} 删除结果
 */
ipcMain.handle('students/delete', async (_e, id) => {
  return deleteStudent(id);
});

/**
 * 恢复已删除学生
 * @param {number} id - 学生ID
 * @returns {Object} 恢复结果
 */
ipcMain.handle('students/restore', async (_e, id) => {
  return restoreStudent(id);
});

/**
 * 硬删除学生（彻底删除记录）
 * @param {number} id - 学生ID
 * @returns {Object} 删除结果
 */
ipcMain.handle('students/hard-delete', async (_e, id) => {
  return hardDeleteStudent(id);
});

// -------------------------- 积分管理接口 --------------------------

/**
 * 添加积分交易记录
 * @param {Object} payload - 交易信息
 * @returns {Object} 交易结果
 */
ipcMain.handle('points/add', async (_e, payload) => {
  return addTransaction(payload);
});

/**
 * 获取积分交易记录列表
 * @param {Object} payload - 查询条件
 * @returns {Array} 交易记录数组
 */
ipcMain.handle('points/list', async (_e, payload) => {
  return listTransactions(payload || {});
});

/**
 * 导出积分明细为CSV文件
 * @param {Object} payload - 导出条件
 * @returns {Object} 导出结果
 */
ipcMain.handle('points/export', async (_e, payload) => {
  const fs = require('fs');
  
  // 生成临时CSV文件
  const tmp = exportTransactionsCSV(payload || {});
  
  // 显示保存对话框
  const ret = await dialog.showSaveDialog({
    title: '保存积分明细',
    filters: [{ name: 'CSV', extensions: ['csv'] }],
    defaultPath: 'transactions.csv'
  });
  
  // 用户取消操作
  if (ret.canceled || !ret.filePath) return { ok: false, message: '已取消' };
  
  // 保存文件
  const content = fs.readFileSync(tmp.file, 'utf8');
  fs.writeFileSync(ret.filePath, content, 'utf8');
  
  return { ok: true, file: ret.filePath };
});

// -------------------------- 系统功能接口 --------------------------

/**
 * 执行系统备份
 * @returns {Object} 备份结果
 */
ipcMain.handle('system/backup', async () => {
  return makeBackup();
});

/**
 * 导出学生名单为CSV文件
 * @returns {Object} 导出结果
 */
ipcMain.handle('students/export', async () => {
  const fs = require('fs');
  
  // 显示保存对话框
  const ret = await dialog.showSaveDialog({
    title: '保存学生名单',
    filters: [{ name: 'CSV', extensions: ['csv'] }],
    defaultPath: 'students.csv'
  });
  
  // 用户取消操作
  if (ret.canceled || !ret.filePath) return { ok: false, message: '已取消' };
  
  // 生成并保存CSV内容
  const csv = getStudentsCSVContent();
  fs.writeFileSync(ret.filePath, csv, 'utf8');
  
  return { ok: true, file: ret.filePath };
});

/**
 * 从CSV文件导入学生名单
 * @returns {Object} 导入结果
 */
ipcMain.handle('students/import', async () => {
  // 显示文件选择对话框
  const ret = await dialog.showOpenDialog({
    title: '选择学生CSV文件',
    filters: [{ name: 'CSV', extensions: ['csv'] }],
    properties: ['openFile']
  });
  
  // 用户取消操作
  if (ret.canceled || ret.filePaths.length === 0) return { ok: false, message: '已取消' };
  
  // 执行导入
  return importFromCSV(ret.filePaths[0]);
});

/**
 * 生成学生导入模板CSV
 * @returns {Object} 生成结果
 */
ipcMain.handle('students/template', async () => {
  const fs = require('fs');
  
  // 显示保存对话框
  const ret = await dialog.showSaveDialog({
    title: '保存导入模板',
    filters: [{ name: 'CSV', extensions: ['csv'] }],
    defaultPath: 'students-template.csv'
  });
  
  // 用户取消操作
  if (ret.canceled || !ret.filePath) return { ok: false, message: '已取消' };
  
  // 生成并保存模板内容
  const csv = getTemplateCSVContent();
  fs.writeFileSync(ret.filePath, csv, 'utf8');
  
  return { ok: true, file: ret.filePath };
});

// -------------------------- 排名统计接口 --------------------------

/**
 * 获取积分排名数据
 * @param {Object} payload - 查询条件
 * @returns {Array} 排名数据数组
 */
ipcMain.handle('ranking/get', async (_e, payload) => {
  return getRanking(payload || {});
});