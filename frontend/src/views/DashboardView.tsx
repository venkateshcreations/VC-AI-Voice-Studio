import React from "react";
import {
  Activity,
  Cpu,
  FolderKanban,
  History,
  Mic2,
  Sparkles,
  Users,
} from "lucide-react";
import type { AudioProject, HistoryItem, ModelsStatus, NavTab, VoiceInfo } from "../types";

interface DashboardViewProps {
  onNavigate: (tab: NavTab) => void;
  modelsStatus: ModelsStatus | null;
  voices: VoiceInfo[];
  projects: AudioProject[];
  history: HistoryItem[];
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  modelsStatus,
  voices,
  projects,
  history,
}) => {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div
        className="card"
        style={{
          background:
            "linear-gradient(135deg, rgba(99,102,241,0.16) 0%, rgba(139,92,246,0.08) 100%)",
        }}
      >
        <div className="row-between" style={{ flexWrap: "wrap", gap: 14 }}>
          <div>
            <h2 style={{ margin: "0 0 6px", fontSize: 22 }}>VC - AI Voice Studio</h2>
            <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
              Your Private AI Voice Generation Studio — 100% offline, local Kokoro TTS &amp; Ollama.
            </p>
          </div>
          <div className="row">
            <button className="btn btn-primary" onClick={() => onNavigate("tts")}>
              <Mic2 size={16} /> Open Text to Speech
            </button>
            <button className="btn" onClick={() => onNavigate("prompt")}>
              <Sparkles size={16} /> Prompt to Speech
            </button>
          </div>
        </div>
      </div>

      <div className="grid-3">
        <div className="card card-interactive">
          <div className="row-between">
            <span className="muted">Kokoro TTS Engine</span>
            <span className="icon-3d c-emerald">
              <Activity size={16} />
            </span>
          </div>
          <div style={{ fontSize: 20, fontWeight: 700, marginTop: 8 }}>
            {modelsStatus?.kokoro.ready ? `${voices.length} Voices Ready` : "Setup Required"}
          </div>
          <div className="muted" style={{ marginTop: 4 }}>
            Hardware: {modelsStatus?.hardware.mode || "CPU"} (ONNX Runtime)
          </div>
        </div>

        <div className="card card-interactive">
          <div className="row-between">
            <span className="muted">Local Ollama LLM</span>
            <span className="icon-3d c-amber">
              <Cpu size={16} />
            </span>
          </div>
          <div style={{ fontSize: 20, fontWeight: 700, marginTop: 8 }}>
            {modelsStatus?.ollama.running
              ? `${modelsStatus.ollama.models.length} Models`
              : "Offline"}
          </div>
          <div className="muted" style={{ marginTop: 4 }}>
            {modelsStatus?.ollama.running
              ? "Prompt-to-Speech & Enhancement active"
              : "Optional — TTS works without Ollama"}
          </div>
        </div>

        <div className="card card-interactive">
          <div className="row-between">
            <span className="muted">Saved Workspace</span>
            <span className="icon-3d c-cyan">
              <FolderKanban size={16} />
            </span>
          </div>
          <div style={{ fontSize: 20, fontWeight: 700, marginTop: 8 }}>
            {projects.length} Projects
          </div>
          <div className="muted" style={{ marginTop: 4 }}>
            {history.length} generated clips in history
          </div>
        </div>
      </div>

      {modelsStatus?.warnings && modelsStatus.warnings.length > 0 && (
        <div className="banner-warn">
          <strong>Environment Notes:</strong>
          <ul style={{ margin: "6px 0 0 18px", padding: 0 }}>
            {modelsStatus.warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <div className="row-between" style={{ marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 15 }}>Quick Workflows</h3>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <button
              className="card-subtle row-between"
              style={{ cursor: "pointer", border: "1px solid var(--border)", textAlign: "left" }}
              onClick={() => onNavigate("tts")}
            >
              <div>
                <div style={{ fontWeight: 600 }}>Text to Speech</div>
                <div className="muted">Convert long documents or scripts into natural speech.</div>
              </div>
              <span className="icon-3d c-violet"><Mic2 size={15} /></span>
            </button>

            <button
              className="card-subtle row-between"
              style={{ cursor: "pointer", border: "1px solid var(--border)", textAlign: "left" }}
              onClick={() => onNavigate("prompt")}
            >
              <div>
                <div style={{ fontWeight: 600 }}>Prompt to Speech</div>
                <div className="muted">Describe a narrator style and let Ollama match a voice.</div>
              </div>
              <span className="icon-3d c-amber"><Sparkles size={15} /></span>
            </button>

            <button
              className="card-subtle row-between"
              style={{ cursor: "pointer", border: "1px solid var(--border)", textAlign: "left" }}
              onClick={() => onNavigate("voices")}
            >
              <div>
                <div style={{ fontWeight: 600 }}>Explore Voice Library</div>
                <div className="muted">Audition all {voices.length} local Kokoro voices.</div>
              </div>
              <span className="icon-3d c-cyan"><Users size={15} /></span>
            </button>
          </div>
        </div>

        <div className="card">
          <div className="row-between" style={{ marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 15 }}>Recent Generations</h3>
            <button className="btn btn-sm" onClick={() => onNavigate("history")}>
              <History size={13} /> View All
            </button>
          </div>
          {history.length === 0 ? (
            <p className="muted">No audio generated yet. Start in Text to Speech!</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {history.slice(0, 5).map((item) => (
                <div key={item.id} className="card-subtle row-between" style={{ padding: "10px 12px" }}>
                  <div style={{ overflow: "hidden" }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{item.title}</div>
                    <div className="muted" style={{ fontSize: 11.5 }}>
                      {item.voice_id} • {item.duration_seconds.toFixed(1)}s
                    </div>
                  </div>
                  <span className="badge">{item.source.toUpperCase()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
