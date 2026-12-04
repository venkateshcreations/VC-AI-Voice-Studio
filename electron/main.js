const { app, BrowserWindow, dialog, ipcMain, shell } = require("electron");
const { execFileSync, spawn } = require("child_process");
const fs = require("fs");
const net = require("net");
const path = require("path");

let mainWindow = null;
let pythonProcess = null;
let backendPort = 8765;

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function findFreePort(startPort) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.on("error", () => resolve(findFreePort(startPort + 1)));
    server.listen(startPort, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function startPythonBackend(port) {
  const isPackaged = app.isPackaged;
  if (isPackaged) {
    const exePath = path.join(process.resourcesPath, "backend", "vc-voice-engine.exe");
    if (fs.existsSync(exePath)) {
      pythonProcess = spawn(exePath, ["--port", String(port)], {
        stdio: "ignore",
        windowsHide: true,
      });
      return;
    }
  }

  const backendDir = path.join(__dirname, "..", "backend");
  const pythonCmd = process.env.VC_PYTHON_PATH || "python";
  pythonProcess = spawn(
    pythonCmd,
    ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", String(port)],
    {
      cwd: backendDir,
      stdio: "ignore",
      windowsHide: true,
    }
  );
}

function stopPythonBackend() {
  if (pythonProcess) {
    try {
      if (process.platform === "win32") {
        execFileSync("taskkill", ["/pid", String(pythonProcess.pid), "/f", "/t"], {
          windowsHide: true,
          stdio: "ignore",
        });
      } else {
        pythonProcess.kill("SIGTERM");
      }
    } catch {
      // process already exited
    }
    pythonProcess = null;
  }
}

async function createWindow() {
  backendPort = await findFreePort(8765);
  startPythonBackend(backendPort);

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 980,
    minHeight: 680,
    title: "VC - AI Voice Studio",
    icon: path.join(__dirname, "..", "assets", "icon.ico"),
    backgroundColor: "#0b0d12",
    autoHideMenuBar: true,
    show: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, "..", "frontend", "dist", "index.html"));
  }
}

ipcMain.handle("get-backend-url", () => `http://127.0.0.1:${backendPort}`);

ipcMain.handle("open-text-file", async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    properties: ["openFile"],
    filters: [{ name: "Text Files", extensions: ["txt", "md"] }],
  });
  if (res.canceled || res.filePaths.length === 0) return null;
  return res.filePaths.map((fp) => ({
    name: path.basename(fp),
    content: fs.readFileSync(fp, "utf-8"),
  }));
});

ipcMain.handle("choose-folder", async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    properties: ["openDirectory", "createDirectory"],
  });
  if (res.canceled || res.filePaths.length === 0) return null;
  return res.filePaths[0];
});

ipcMain.handle("choose-file", async (_event, filters) => {
  const res = await dialog.showOpenDialog(mainWindow, {
    properties: ["openFile"],
    filters: filters || [{ name: "All Files", extensions: ["*"] }],
  });
  if (res.canceled || res.filePaths.length === 0) return null;
  return res.filePaths[0];
});

ipcMain.handle("open-path-in-explorer", (_event, targetPath) => {
  shell.showItemInFolder(targetPath);
});

app.whenReady().then(() => {
  if (gotTheLock) createWindow();
});

app.on("window-all-closed", () => {
  stopPythonBackend();
  if (process.platform !== "darwin") app.quit();
});

app.on("will-quit", () => {
  stopPythonBackend();
});
