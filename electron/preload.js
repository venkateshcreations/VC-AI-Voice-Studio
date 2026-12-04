const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  getBackendUrl: () => ipcRenderer.invoke("get-backend-url"),
  openTextFile: () => ipcRenderer.invoke("open-text-file"),
  chooseFolder: () => ipcRenderer.invoke("choose-folder"),
  chooseFile: (filters) => ipcRenderer.invoke("choose-file", filters),
  openPathInExplorer: (targetPath) => ipcRenderer.invoke("open-path-in-explorer", targetPath),
});
