import React, { useState } from "react";
import { FolderOpen, Save } from "lucide-react";
import { api } from "../api";
import type { AppSettings, ModelsStatus, VoiceInfo } from "../types";

interface SettingsViewProps {
  settings: AppSettings;
  voices: VoiceInfo[];
  modelsStatus: ModelsStatus | null;
  onUpdated: (s: AppSettings) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  voices,
  modelsStatus,
  onUpdated,
}) => {
  const [form, setForm] = useState<AppSettings>(settings);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = async () => {
    const updated = await api.updateSettings(form);
    onUpdated(updated);
    setSavedMsg("Settings saved locally.");
    setTimeout(() => setSavedMsg(null), 3000);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 860 }}>
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="grid-2">
          <div>
            <label className="label">Default Voice</label>
            <select
              className="select"
              value={form.default_voice}
              onChange={(e) => setForm({ ...form, default_voice: e.target.value })}
            >
              {voices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.accent})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Default Language</label>
            <select
              className="select"
              value={form.default_language}
              onChange={(e) => setForm({ ...form, default_language: e.target.value })}
            >
              <option value="en-us">English (US)</option>
              <option value="en-gb">English (UK)</option>
              <option value="hi">Hindi</option>
              <option value="es">Spanish</option>
              <option value="fr-fr">French</option>
              <option value="ja">Japanese</option>
            </select>
          </div>

          <div>
            <label className="label">Default Export Format</label>
            <select
              className="select"
              value={form.default_output_format}
              onChange={(e) =>
                setForm({
                  ...form,
                  default_output_format: e.target.value as "wav" | "mp3" | "flac",
                })
              }
            >
              <option value="wav">WAV (Uncompressed)</option>
              <option value="mp3">MP3 (Compressed)</option>
              <option value="flac">FLAC (Lossless)</option>
            </select>
          </div>

          <div>
            <label className="label">Audio Quality</label>
            <select
              className="select"
              value={form.audio_quality}
              onChange={(e) =>
                setForm({ ...form, audio_quality: e.target.value as "standard" | "high" })
              }
            >
              <option value="high">High (32-bit float WAV / 320kbps MP3)</option>
              <option value="standard">Standard (16-bit PCM WAV / 192kbps MP3)</option>
            </select>
          </div>

          <div>
            <label className="label">Theme</label>
            <select
              className="select"
              value={form.theme}
              onChange={(e) =>
                setForm({ ...form, theme: e.target.value as "dark" | "light" })
              }
            >
              <option value="dark">Dark (Default)</option>
              <option value="light">Light</option>
            </select>
          </div>

          <div>
            <label className="label">Default Playback Speed ({form.default_playback_speed}x)</label>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.05}
              value={form.default_playback_speed}
              onChange={(e) =>
                setForm({ ...form, default_playback_speed: Number(e.target.value) })
              }
              style={{ width: "100%", marginTop: 8 }}
            />
          </div>
        </div>

        <div>
          <label className="label">Default Audio Output Folder</label>
          <div className="row">
            <input
              className="input"
              value={form.audio_output_folder}
              onChange={(e) => setForm({ ...form, audio_output_folder: e.target.value })}
            />
            {window.electronAPI?.chooseFolder && (
              <button
                className="btn"
                onClick={async () => {
                  const p = await window.electronAPI?.chooseFolder();
                  if (p) setForm({ ...form, audio_output_folder: p });
                }}
              >
                <FolderOpen size={15} /> Browse
              </button>
            )}
          </div>
        </div>

        <div className="grid-2">
          <div>
            <label className="label">Ollama Model (for Prompt-to-Speech &amp; Enhance)</label>
            {modelsStatus?.ollama.models && modelsStatus.ollama.models.length > 0 ? (
              <select
                className="select"
                value={form.ollama_model}
                onChange={(e) => setForm({ ...form, ollama_model: e.target.value })}
              >
                {modelsStatus.ollama.models.map((m) => (
                  <option key={m.name} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                className="input"
                value={form.ollama_model}
                onChange={(e) => setForm({ ...form, ollama_model: e.target.value })}
              />
            )}
          </div>

          <div>
            <label className="label">Whisper Model Size</label>
            <select
              className="select"
              value={form.whisper_model_size}
              onChange={(e) => setForm({ ...form, whisper_model_size: e.target.value })}
            >
              <option value="tiny">tiny (Fastest)</option>
              <option value="base">base (Balanced)</option>
              <option value="small">small (Better accuracy)</option>
              <option value="medium">medium (High accuracy)</option>
            </select>
          </div>

          <div>
            <label className="label">Hardware Acceleration</label>
            <select
              className="select"
              value={form.hardware_acceleration}
              onChange={(e) =>
                setForm({ ...form, hardware_acceleration: e.target.value as "auto" | "cpu" })
              }
            >
              <option value="auto">Auto (Use GPU if available)</option>
              <option value="cpu">CPU Only</option>
            </select>
          </div>

          <div>
            <label className="label">Python Environment</label>
            <input
              className="input"
              value={form.python_environment}
              onChange={(e) => setForm({ ...form, python_environment: e.target.value })}
            />
          </div>
        </div>

        <div className="row" style={{ gap: 20 }}>
          <label className="row" style={{ cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={form.auto_save_history}
              onChange={(e) => setForm({ ...form, auto_save_history: e.target.checked })}
            />
            <span>Auto-save generations to History</span>
          </label>
          <label className="row" style={{ cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={form.launch_minimized}
              onChange={(e) => setForm({ ...form, launch_minimized: e.target.checked })}
            />
            <span>Start minimized</span>
          </label>
        </div>

        <div className="row-between" style={{ marginTop: 6 }}>
          <span style={{ color: "var(--success)", fontSize: 13 }}>{savedMsg || ""}</span>
          <button className="btn btn-primary" onClick={handleSave}>
            <Save size={15} /> Save Settings
          </button>
        </div>
      </div>
    </div>
  );
};
