const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("whiskeyDesktop", Object.freeze({
  getStatus: () => ipcRenderer.invoke("whiskey:get-status")
}));
