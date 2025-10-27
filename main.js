const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');
const { listStudents, createStudent, exportToCSV, importFromCSV, generateTemplateCSV, getTemplateCSVContent, updateStudent, deleteStudent, getStudentsCSVContent, restoreStudent, hardDeleteStudent } = require('./services/students');
const { dialog } = require('electron');
const { addTransaction, listTransactions, exportTransactionsCSV } = require('./services/points');
const { makeBackup } = require('./services/backup');
const { getRanking } = require('./services/ranking');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 1000,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // 取消应用菜单
  Menu.setApplicationMenu(null);
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC placeholders for future DB operations
ipcMain.handle('app/ping', async () => {
  return { ok: true, ts: Date.now() };
});

ipcMain.handle('students/list', async () => {
  return listStudents();
});

ipcMain.handle('students/create', async (_e, payload) => {
  return createStudent(payload);
});

ipcMain.handle('students/update', async (_e, { id, payload }) => {
  return updateStudent(id, payload);
});

ipcMain.handle('students/delete', async (_e, id) => {
  return deleteStudent(id);
});

ipcMain.handle('students/restore', async (_e, id) => {
  return restoreStudent(id);
});

ipcMain.handle('students/hard-delete', async (_e, id) => {
  return hardDeleteStudent(id);
});

ipcMain.handle('points/add', async (_e, payload) => {
  return addTransaction(payload);
});

ipcMain.handle('points/list', async (_e, payload) => {
  return listTransactions(payload || {});
});

ipcMain.handle('points/export', async (_e, payload) => {
  const { dialog } = require('electron');
  const fs = require('fs');
  const tmp = exportTransactionsCSV(payload || {});
  const ret = await dialog.showSaveDialog({
    title: '保存积分明细',
    filters: [{ name: 'CSV', extensions: ['csv'] }],
    defaultPath: 'transactions.csv'
  });
  if (ret.canceled || !ret.filePath) return { ok: false, message: '已取消' };
  const content = fs.readFileSync(tmp.file, 'utf8');
  fs.writeFileSync(ret.filePath, content, 'utf8');
  return { ok: true, file: ret.filePath };
});

ipcMain.handle('system/backup', async () => {
  return makeBackup();
});

ipcMain.handle('students/export', async () => {
  const { dialog } = require('electron');
  const fs = require('fs');
  const ret = await dialog.showSaveDialog({
    title: '保存学生名单',
    filters: [{ name: 'CSV', extensions: ['csv'] }],
    defaultPath: 'students.csv'
  });
  if (ret.canceled || !ret.filePath) return { ok: false, message: '已取消' };
  const csv = getStudentsCSVContent();
  fs.writeFileSync(ret.filePath, csv, 'utf8');
  return { ok: true, file: ret.filePath };
});

ipcMain.handle('students/import', async () => {
  const ret = await dialog.showOpenDialog({
    title: '选择学生CSV文件',
    filters: [{ name: 'CSV', extensions: ['csv'] }],
    properties: ['openFile']
  });
  if (ret.canceled || ret.filePaths.length === 0) return { ok: false, message: '已取消' };
  return importFromCSV(ret.filePaths[0]);
});

ipcMain.handle('students/template', async () => {
  const { dialog } = require('electron');
  const fs = require('fs');
  const ret = await dialog.showSaveDialog({
    title: '保存导入模板',
    filters: [{ name: 'CSV', extensions: ['csv'] }],
    defaultPath: 'students-template.csv'
  });
  if (ret.canceled || !ret.filePath) return { ok: false, message: '已取消' };
  const csv = getTemplateCSVContent();
  fs.writeFileSync(ret.filePath, csv, 'utf8');
  return { ok: true, file: ret.filePath };
});

ipcMain.handle('ranking/get', async (_e, payload) => {
  return getRanking(payload || {});
});

