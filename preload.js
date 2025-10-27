const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  ping: () => ipcRenderer.invoke('app/ping'),
  students: {
    list: () => ipcRenderer.invoke('students/list'),
    create: (payload) => ipcRenderer.invoke('students/create', payload),
    update: (id, payload) => ipcRenderer.invoke('students/update', { id, payload }),
    remove: (id) => ipcRenderer.invoke('students/delete', id),
    restore: (id) => ipcRenderer.invoke('students/restore', id),
    hardDelete: (id) => ipcRenderer.invoke('students/hard-delete', id),
    export: () => ipcRenderer.invoke('students/export'),
    import: () => ipcRenderer.invoke('students/import'),
    template: () => ipcRenderer.invoke('students/template'),
  },
  points: {
    add: (payload) => ipcRenderer.invoke('points/add', payload),
    list: (payload) => ipcRenderer.invoke('points/list', payload),
    export: (payload) => ipcRenderer.invoke('points/export', payload),
  },
  ranking: {
    get: (payload) => ipcRenderer.invoke('ranking/get', payload),
  },
  system: {
    backup: () => ipcRenderer.invoke('system/backup')
  }
});

