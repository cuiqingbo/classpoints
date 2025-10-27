/**
 * 班级积分管理系统 - Electron预加载脚本
 * 负责在渲染进程和主进程间建立安全通信桥梁，暴露有限的API接口
 */

// 导入Electron上下文桥和IPC渲染器模块
const { contextBridge, ipcRenderer } = require('electron');

/**
 * 通过contextBridge向渲染进程暴露API
 * 采用白名单机制，只暴露必要的通信接口，确保安全性
 */
contextBridge.exposeInMainWorld('api', {
  /**
   * 基础通信测试接口
   * @returns {Promise<string>} 主进程响应结果
   */
  ping: () => ipcRenderer.invoke('app/ping'),

  /**
   * 学生管理相关API
   * 封装学生数据的CRUD操作和导入导出功能
   */
  students: {
    list: () => ipcRenderer.invoke('students/list'),                      // 获取学生列表
    create: (payload) => ipcRenderer.invoke('students/create', payload), // 创建新学生
    update: (id, payload) => ipcRenderer.invoke('students/update', { id, payload }), // 更新学生信息
    remove: (id) => ipcRenderer.invoke('students/delete', id),           // 软删除学生
    restore: (id) => ipcRenderer.invoke('students/restore', id),         // 恢复已删除学生
    hardDelete: (id) => ipcRenderer.invoke('students/hard-delete', id),  // 硬删除学生（彻底删除）
    export: () => ipcRenderer.invoke('students/export'),                 // 导出学生数据
    import: () => ipcRenderer.invoke('students/import'),                 // 导入学生数据
    template: () => ipcRenderer.invoke('students/template')              // 获取导入模板
  },

  /**
   * 积分管理相关API
   * 处理积分的添加、查询和导出功能
   */
  points: {
    add: (payload) => ipcRenderer.invoke('points/add', payload),         // 添加积分记录
    list: (payload) => ipcRenderer.invoke('points/list', payload),       // 查询积分记录
    export: (payload) => ipcRenderer.invoke('points/export', payload)    // 导出积分记录
  },

  /**
   * 积分排名相关API
   * 提供不同维度的积分排名查询
   */
  ranking: {
    get: (payload) => ipcRenderer.invoke('ranking/get', payload)         // 获取积分排名数据
  },

  /**
   * 系统功能相关API
   * 处理系统级操作如备份等
   */
  system: {
    backup: () => ipcRenderer.invoke('system/backup')                    // 备份系统数据
  }
});