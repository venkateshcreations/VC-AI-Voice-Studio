import React, { useCallback, useEffect, useState } from "react";
import {
  Cpu,
  FolderKanban,
  History,
  Info,
  LayoutDashboard,
  Mic2,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Users,
} from "lucide-react";
import { api, initApiBaseUrl } from "./api";
import type {
  AppSettings,
  AudioProject,
  HistoryItem,
  ModelsStatus,
  NavTab,
  VoiceInfo,
} from "./types";
import { AboutView } from "./views/AboutView";
import { DashboardView } from "./views/DashboardView";
import { ModelManagerView } from "./views/ModelManagerView";
import { HistoryView, ProjectsView } from "./views/ProjectsHistoryViews";
import { PromptToSpeechView } from "./views/PromptToSpeechView";
import { SettingsView } from "./views/SettingsView";
import { TextToSpeechView } from "./views/TextToSpeechView";
import { VoiceLibraryView } from "./views/VoiceLibraryView";

const NAV_ITEMS: { id: NavTab; label: string; colorClass: string; icon: React.ReactNode }[] = [
  { id: "dashboard", label: "Dashboard", colorClass: "c-indigo", icon: <LayoutDashboard size={15} /> },
  { id: "tts", label: "Text to Speech", colorClass: "c-violet", icon: <Mic2 size={15} /> },
  { id: "prompt", label: "Prompt to Speech", colorClass: "c-amber", icon: <Sparkles size={15} /> },
  { id: "voices", label: "Voice Library", colorClass: "c-cyan", icon: <Users size={15} /> },
  { id: "projects", label: "My Audio Projects", colorClass: "c-emerald", icon: <FolderKanban size={15} /> },
  { id: "history", label: "Audio History", colorClass: "c-rose", icon: <History size={15} /> },
  { id: "models", label: "Model Manager", colorClass: "c-blue", icon: <Cpu size={15} /> },
  { id: "settings", label: "Settings", colorClass: "c-orange", icon: <Settings size={15} /> },
  { id: "about", label: "About", colorClass: "c-fuchsia", icon: <Info size={15} /> },
];

export default function App() {
  const [tab, setTab] = useState<NavTab>("dashboard");
  const [ready, setReady] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);

  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [voices, setVoices] = useState<VoiceInfo[]>([]);
  const [selectedVoice, setSelectedVoice] = useState("af_heart");
  const [modelsStatus, setModelsStatus] = useState<ModelsStatus | null>(null);
  const [projects, setProjects] = useState<AudioProject[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [activeProject, setActiveProject] = useState<AudioProject | null>(null);

  const loadAll = useCallback(async () => {
    setBootError(null);
    const startMs = Date.now();
    const maxAttempts = 35;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        await initApiBaseUrl();
        const [s, vRes, mStatus, pRes, hRes] = await Promise.all([
          api.getSettings(),
          api.getVoices(),
          api.getModelsStatus(),
          api.listProjects(),
          api.listHistory(),
        ]);
        setSettings(s);
        document.documentElement.setAttribute("data-theme", s.theme || "dark");
        setVoices(vRes.voices || []);
        if (vRes.voices?.length > 0) {
          const hasDefault = vRes.voices.some((v) => v.id === s.default_voice);
          setSelectedVoice(hasDefault ? s.default_voice : vRes.voices[0].id);
        }
        setModelsStatus(mStatus);
        setProjects(pRes.projects || []);
        setHistory(hRes.history || []);
        setBootError(null);
        const elapsed = Date.now() - startMs;
        if (elapsed < 1100) {
          await new Promise((r) => setTimeout(r, 1100 - elapsed));
        }
        setReady(true);
        return;
      } catch (err: unknown) {
        if (attempt === maxAttempts - 1) {
          setBootError(
            err instanceof Error
              ? `Cannot connect to local Python AI engine: ${err.message}`
              : "Cannot connect to local Python AI engine."
          );
          return;
        }
        await new Promise((r) => setTimeout(r, 400));
      }
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const refreshProjects = async () => {
    const res = await api.listProjects();
    setProjects(res.projects || []);
  };

  const refreshHistory = async () => {
    const res = await api.listHistory();
    setHistory(res.history || []);
  };

  const refreshModelsAndVoices = async () => {
    const [m, v] = await Promise.all([api.getModelsStatus(), api.getVoices()]);
    setModelsStatus(m);
    setVoices(v.voices || []);
  };

  const handleToggleFavorite = async (voiceId: string) => {
    const res = await api.toggleFavoriteVoice(voiceId);
    setVoices((prev) =>
      prev.map((v) => (v.id === voiceId ? { ...v, is_favorite: res.is_favorite } : v))
    );
  };

  const handleSettingsUpdated = (updated: AppSettings) => {
    setSettings(updated);
    document.documentElement.setAttribute("data-theme", updated.theme || "dark");
  };

  const handleToggleTheme = async () => {
    if (!settings) return;
    const nextTheme = settings.theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", nextTheme);
    setSettings({ ...settings, theme: nextTheme });
    try {
      const updated = await api.updateSettings({ theme: nextTheme });
      setSettings(updated);
    } catch {
      // keep local visual toggle even if request fails
    }
  };

  const activeTitle = NAV_ITEMS.find((n) => n.id === tab)?.label || "VC - AI Voice Studio";

  if (!ready) {
    return (
      <div className="splash-screen">
        <div className="splash-logo-wrap">
          <div className="splash-ring" />
          <div className="splash-ring ring-2" />
          <img src="./logo.png" alt="VC - AI Voice Studio" className="splash-logo" />
        </div>

        <h2 style={{ margin: "0 0 6px", fontSize: 22 }}>VC - AI Voice Studio</h2>
        <p className="muted" style={{ margin: 0 }}>
          Your Private AI Voice Generation Studio
        </p>

        {bootError ? (
          <div style={{ marginTop: 22, maxWidth: 440 }}>
            <div className="banner-err" style={{ marginBottom: 14 }}>
              {bootError}
            </div>
            <button className="btn btn-primary" onClick={loadAll}>
              Retry Connection
            </button>
          </div>
        ) : (
          <>
            <div className="splash-eq" aria-hidden="true">
              <div className="splash-bar" />
              <div className="splash-bar" />
              <div className="splash-bar" />
              <div className="splash-bar" />
              <div className="splash-bar" />
            </div>
            <span className="muted" style={{ fontSize: 12 }}>
              Initializing local Kokoro TTS &amp; studio workspace...
            </span>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <img src="./logo.png" alt="VC - AI Voice Studio" className="brand-logo" />
          <div>
            <div className="brand-title">VC - AI Voice Studio</div>
            <div className="brand-sub">Offline Local Studio</div>
          </div>
        </div>

        <nav className="nav-list">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${tab === item.id ? "active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              <span className={`icon-3d ${item.colorClass}`}>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="status-pill">
            <span className={`dot ${modelsStatus?.kokoro.ready ? "ok" : "err"}`} />
            <span>Kokoro: {modelsStatus?.kokoro.ready ? "Ready" : "Missing"}</span>
          </div>
          <div className="status-pill">
            <span className={`dot ${modelsStatus?.ollama.running ? "ok" : "warn"}`} />
            <span>Ollama: {modelsStatus?.ollama.running ? "Connected" : "Offline"}</span>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <h1 className="topbar-title">{activeTitle}</h1>
          <div className="row">
            <span className="badge">100% Local • Private</span>
            {voices.length > 0 && (
              <span className="badge badge-accent">Voice: {selectedVoice}</span>
            )}
            <button
              className="btn btn-sm"
              onClick={handleToggleTheme}
              title={`Switch to ${settings?.theme === "dark" ? "Light" : "Dark"} Theme`}
            >
              {settings?.theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
              {settings?.theme === "dark" ? "Light" : "Dark"}
            </button>
          </div>
        </header>

        <div className="content-scroll">
          {tab === "dashboard" && (
            <DashboardView
              onNavigate={setTab}
              modelsStatus={modelsStatus}
              voices={voices}
              projects={projects}
              history={history}
            />
          )}

          {tab === "tts" && settings && (
            <TextToSpeechView
              voices={voices}
              selectedVoice={selectedVoice}
              onSelectVoice={setSelectedVoice}
              settings={settings}
              activeProject={activeProject}
              onProjectSaved={refreshProjects}
              onHistoryUpdated={refreshHistory}
            />
          )}

          {tab === "prompt" && settings && (
            <PromptToSpeechView
              settings={settings}
              ollamaRunning={Boolean(modelsStatus?.ollama.running)}
              onHistoryUpdated={refreshHistory}
            />
          )}

          {tab === "voices" && (
            <VoiceLibraryView
              voices={voices}
              selectedVoice={selectedVoice}
              onSelectVoice={setSelectedVoice}
              onToggleFavorite={handleToggleFavorite}
              onUseInTTS={(id) => {
                setSelectedVoice(id);
                setTab("tts");
              }}
            />
          )}

          {tab === "projects" && (
            <ProjectsView
              projects={projects}
              onOpenProject={(p) => {
                setActiveProject(p);
                setTab("tts");
              }}
              onRefresh={refreshProjects}
            />
          )}

          {tab === "history" && (
            <HistoryView
              history={history}
              onRefresh={refreshHistory}
              onLoadTextToTTS={(txt, vid) => {
                setActiveProject({
                  id: "",
                  title: "From History",
                  text: txt,
                  voice_id: vid,
                  language: "en-us",
                  speed: 1.0,
                  sentence_pause: 0.25,
                  clause_pause: 0.1,
                  preset: null,
                  audio_path: null,
                  duration_seconds: null,
                  created_at: "",
                  updated_at: "",
                });
                setSelectedVoice(vid);
                setTab("tts");
              }}
            />
          )}

          {tab === "models" && settings && (
            <ModelManagerView
              status={modelsStatus}
              settings={settings}
              onRefresh={refreshModelsAndVoices}
              onSettingsUpdated={handleSettingsUpdated}
            />
          )}

          {tab === "settings" && settings && (
            <SettingsView
              settings={settings}
              voices={voices}
              modelsStatus={modelsStatus}
              onUpdated={handleSettingsUpdated}
            />
          )}

          {tab === "about" && <AboutView />}
        </div>
      </main>
    </div>
  );
}
