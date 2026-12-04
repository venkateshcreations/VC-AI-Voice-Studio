# Windows Build & Installer Guide

## 1. Install Dependencies
```powershell
pip install -r backend/requirements.txt
pip install pyinstaller
npm install
npm --prefix frontend install
```

## 2. Bundle the Local Python Engine
```powershell
cd backend
pyinstaller --noconfirm --onedir --name vc-voice-engine --hidden-import uvicorn.logging --hidden-import uvicorn.loops.auto --hidden-import uvicorn.protocols.http.auto --hidden-import aiosqlite run_server.py
cd ..
```
This outputs `backend/dist/vc-voice-engine/vc-voice-engine.exe`, which `electron-builder` automatically packages into `resources/backend/`.

## 3. Build Frontend & Windows NSIS Installer
```powershell
npm run dist:win
```
The Windows 64-bit installer (`VC - AI Voice Studio Setup 1.0.0.exe`) is generated in `dist-installer/` with:
- Desktop shortcut
- Start Menu shortcut
- Custom application icon (`assets/icon.ico`)
- Clean uninstaller

> **Note on AI Models**: Model files (`kokoro-v1.0.onnx`, `voices-v1.0.bin`) are not bundled inside the installer to keep the installer lightweight and respect third-party model distribution. On first launch, the app auto-detects models in `%USERPROFILE%\.cache\kokoro-onnx\` or guides the user in **Model Manager**.
