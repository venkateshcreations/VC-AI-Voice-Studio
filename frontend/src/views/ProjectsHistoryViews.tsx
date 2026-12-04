import React, { useState } from "react";
import { Edit3, FolderOpen, Trash2 } from "lucide-react";
import { api } from "../api";
import type { AudioProject, HistoryItem } from "../types";

interface ProjectsViewProps {
  projects: AudioProject[];
  onOpenProject: (p: AudioProject) => void;
  onRefresh: () => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  onOpenProject,
  onRefresh,
}) => {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");

  const handleRename = async (id: string) => {
    if (!newTitle.trim()) return;
    await api.updateProject(id, { title: newTitle.trim() });
    setRenamingId(null);
    onRefresh();
  };

  const handleDelete = async (id: string) => {
    await api.deleteProject(id);
    onRefresh();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {projects.length === 0 ? (
        <div className="card muted">
          No saved projects yet. Save a project from the Text to Speech workspace.
        </div>
      ) : (
        projects.map((p) => (
          <div key={p.id} className="card row-between" style={{ flexWrap: "wrap", gap: 12 }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              {renamingId === p.id ? (
                <div className="row">
                  <input
                    className="input"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                  />
                  <button className="btn btn-sm btn-primary" onClick={() => handleRename(p.id)}>
                    Save
                  </button>
                  <button className="btn btn-sm" onClick={() => setRenamingId(null)}>
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{p.title}</div>
                  <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                    Voice: {p.voice_id} • {p.text.length} chars • Updated{" "}
                    {new Date(p.updated_at).toLocaleString()}
                  </div>
                </>
              )}
            </div>

            <div className="row">
              <button className="btn btn-sm btn-primary" onClick={() => onOpenProject(p)}>
                <FolderOpen size={13} /> Reopen
              </button>
              <button
                className="btn btn-sm"
                onClick={() => {
                  setRenamingId(p.id);
                  setNewTitle(p.title);
                }}
              >
                <Edit3 size={13} /> Rename
              </button>
              <button className="btn btn-sm btn-danger" onClick={() => handleDelete(p.id)}>
                <Trash2 size={13} /> Delete
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
};

interface HistoryViewProps {
  history: HistoryItem[];
  onRefresh: () => void;
  onLoadTextToTTS: (text: string, voiceId: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  onRefresh,
  onLoadTextToTTS,
}) => {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="row-between">
        <span className="muted">{history.length} generated recordings</span>
        {history.length > 0 && (
          <button
            className="btn btn-sm btn-danger"
            onClick={async () => {
              await api.clearHistory();
              onRefresh();
            }}
          >
            <Trash2 size={13} /> Clear History
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="card muted">No generation history yet.</div>
      ) : (
        history.map((h) => (
          <div key={h.id} className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
              <div>
                <div style={{ fontWeight: 700 }}>{h.title}</div>
                <div className="muted" style={{ fontSize: 12 }}>
                  {h.voice_id} • {h.duration_seconds.toFixed(1)}s •{" "}
                  {new Date(h.created_at).toLocaleString()}
                </div>
              </div>
              <div className="row">
                <button
                  className="btn btn-sm"
                  onClick={() => onLoadTextToTTS(h.full_text, h.voice_id)}
                >
                  Open in Editor
                </button>
                <button
                  className="btn btn-sm btn-danger"
                  onClick={async () => {
                    await api.deleteHistory(h.id);
                    onRefresh();
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
            <div className="muted" style={{ fontSize: 12.5 }}>
              {h.text_preview}
            </div>
            <audio
              controls
              src={api.getAudioFileUrl(h.audio_path)}
              style={{ width: "100%", height: 36 }}
            />
          </div>
        ))
      )}
    </div>
  );
};
