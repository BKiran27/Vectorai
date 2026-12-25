const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vectoraiDesktop', {
  isDesktop: true,
  openFolder: () => ipcRenderer.invoke('dialog:openFolder'),
  getInfo: () => ipcRenderer.invoke('app:getInfo'),
});
