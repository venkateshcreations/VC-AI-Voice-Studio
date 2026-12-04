import React, { useState } from "react";
import { CheckCircle2, Cpu, FolderSearch, RefreshCw, Trash2, XCircle } from "lucide-react";
import { api } from "../api";
import type { AppSettings, ModelsStatus } from "../types";

interface ModelManagerViewProps {
  status: ModelsStatus | null;
  settings: AppSettings;
  onRefresh: () => void;
  onSettingsUpdated: (s: AppSettings) => void;
}

export const ModelManagerView: React.FC<ModelManagerViewProps> = ({
  status,
  settings,
  onRefresh,
  onSettingsUpdated,
}) => {
  const [modelPath, setModelPath] = useState(settings.kokoro_model_path);
  const [voicesPath, setVoicesPath] = useState(settings.kokoro_voices_path);
  const [ollamaEndpoint, setOllamaEndpoint] = useState(settings.ollama_endpoint);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSavePaths = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const updated = await api.updateSettings({
        kokoro_model_path: modelPath,
        kokoro_voices_path: voicesPath,
        ollama_endpoint: ollamaEndpoint,
      });
      onSettingsUpdated(updated);
      await api.unloadModels();
      onRefresh();
      setMsg("Model paths updated and verified.");
    } finally {
      setSaving(false);
    }
  };

  const handleAutoDetect = async () => {
    const res = await api.autoDetectModels();
    setModelPath(res.settings.kokoro_model_path);
    setVoicesPath(res.settings.kokoro_voices_path);
    onSettingsUpdated(res.settings);
    onRefresh();
    setMsg(
      res.found_model
        ? `Detected Kokoro model at ${res.found_model}`
        : "No Kokoro model found in default cache folders."
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="row-between">
        <span className="muted">
          Manage local AI models, paths, Ollama connection, and runtime dependencies.
        </span>
        <div className="row">
          <button className="btn btn-sm" onClick={handleAutoDetect}>
            <FolderSearch size={14} /> Auto-Detect Models
          </button>
          <button
            className="btn btn-sm"
            onClick={async () => {
              await api.unloadModels();
              onRefresh();
              setMsg("Models unloaded from RAM.");
            }}
          >
            <Trash2 size={14} /> Unload RAM
          </button>
          <button className="btn btn-sm btn-primary" onClick={onRefresh}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {msg && (
        <div className="card-subtle" style={{ color: "var(--success)", fontSize: 13 }}>
          {msg}
        </div>
      )}

      {/* Kokoro Card */}
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="row-between">
          <div>
            <h3 style={{ margin: 0, fontSize: 16 }}>Kokoro ONNX TTS Engine</h3>
            <span className="muted">Primary offline text-to-speech engine (Apache-2.0)</span>
          </div>
          {status?.kokoro.ready ? (
            <span className="badge badge-accent">
              <CheckCircle2 size={13} style={{ marginRight: 4 }} /> Ready ({status.kokoro.voices_count}{" "}
              voices)
            </span>
          ) : (
            <span className="badge" style={{ color: "var(--danger)" }}>
              <XCircle size={13} style={{ marginRight: 4 }} /> Missing Model
            </span>
          )}
        </div>

        {!status?.kokoro.ready && (
          <div className="banner-warn">
            <strong>Model Setup Instructions:</strong> Download <code>kokoro-v1.0.onnx</code> and{" "}
            <code>voices-v1.0.bin</code> from the official <code>kokoro-onnx</code> GitHub release
            into <code>%USERPROFILE%\.cache\kokoro-onnx\</code>, or select their paths below.
          </div>
        )}

        <div className="grid-2">
          <div>
            <label className="label">
              Kokoro Model Path ({status?.kokoro.model_size_mb || 0} MB)
            </label>
            <div className="row">
              <input
                className="input"
                value={modelPath}
                onChange={(e) => setModelPath(e.target.value)}
                placeholder="C:\Users\...\kokoro-v1.0.onnx"
              />
              {window.electronAPI?.chooseFile && (
                <button
                  className="btn"
                  onClick={async () => {
                    const p = await window.electronAPI?.chooseFile([
                      { name: "ONNX Model", extensions: ["onnx"] },
                    ]);
                    if (p) setModelPath(p);
                  }}
                >
                  Browse
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="label">
              Voices Binary Path ({status?.kokoro.voices_size_mb || 0} MB)
            </label>
            <div className="row">
              <input
                className="input"
                value={voicesPath}
                onChange={(e) => setVoicesPath(e.target.value)}
                placeholder="C:\Users\...\voices-v1.0.bin"
              />
              {window.electronAPI?.chooseFile && (
                <button
                  className="btn"
                  onClick={async () => {
                    const p = await window.electronAPI?.chooseFile([
                      { name: "Voices Binary", extensions: ["bin", "json"] },
                    ]);
                    if (p) setVoicesPath(p);
                  }}
                >
                  Browse
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Ollama Card */}
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="row-between">
          <div>
            <h3 style={{ margin: 0, fontSize: 16 }}>Local Ollama Integration</h3>
            <span className="muted">
              Optional — powers Prompt-to-Speech &amp; Text Enhancement. TTS works without it.
            </span>
          </div>
          <span className="badge">
            <span className={`dot ${status?.ollama.running ? "ok" : "warn"}`} style={{ marginRight: 6 }} />
            {status?.ollama.running ? "Running" : "Not Running"}
          </span>
        </div>

        <div className="row" style={{ alignItems: "flex-end" }}>
          <div style={{ flex: 1 }}>
            <label className="label">Ollama Local Endpoint</label>
            <input
              className="input"
              value={ollamaEndpoint}
              onChange={(e) => setOllamaEndpoint(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" onClick={handleSavePaths} disabled={saving}>
            {saving ? "Saving..." : "Save & Apply Paths"}
          </button>
        </div>

        {status?.ollama.running && status.ollama.models.length > 0 && (
          <div>
            <label className="label">Detected Local Ollama Models</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {status.ollama.models.map((m) => (
                <span key={m.name} className="badge">
                  {m.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Dependencies & Hardware */}
      <div className="grid-2">
        <div className="card">
          <h3 style={{ margin: "0 0 10px", fontSize: 15 }}>Python Dependencies</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {status &&
              Object.entries(status.dependencies).map(([k, ok]) => (
                <div key={k} className="row-between">
                  <code>{k}</code>
                  <span style={{ color: ok ? "var(--success)" : "var(--danger)", fontSize: 12.5 }}>
                    {ok ? "Installed" : "Missing"}
                  </span>
                </div>
              ))}
          </div>
        </div>

        <div className="card">
          <h3 style={{ margin: "0 0 10px", fontSize: 15 }}>
            <Cpu size={15} style={{ marginRight: 6 }} />
            Hardware &amp; Whisper
          </h3>
          <div className="muted" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div>
              <strong>ONNX Providers:</strong> {status?.hardware.onnx_providers.join(", ")}
            </div>
            <div>
              <strong>Active Mode:</strong> {status?.hardware.mode}
            </div>
            <div>
              <strong>Whisper STT:</strong>{" "}
              {status?.whisper.available ? "Available (faster-whisper)" : "Not installed"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
