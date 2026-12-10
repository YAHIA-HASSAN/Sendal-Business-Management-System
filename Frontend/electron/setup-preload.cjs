const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sendalSetup', {
  inspectOldDatabase: () => ipcRenderer.invoke('sendal:inspect-old-database'),
  chooseDatabase: (action) => ipcRenderer.invoke('sendal:choose-database', action),
});
