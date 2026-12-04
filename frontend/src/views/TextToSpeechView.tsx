import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Clipboard,
  FileAudio,
  FileText,
  Files,
  GitCompare,
  Play,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { api } from "../api";
import { AudioPlayer } from "../components/AudioPlayer";
import { VOICE_PRESETS } from "../presets";
import type {
  AppSettings,
  AudioProject,
  JobStatus,
  TTSResult,
  VoiceInfo,
} from "../types";

interface TextToSpeechViewProps {
  voices: VoiceInfo[];
  selectedVoice: string;
  onSelectVoice: (id: string) => void;
  settings: AppSettings;
  activeProject: AudioProject | null;
  onProjectSaved: () => void;
  onHistoryUpdated: () => void;
}

export const TextToSpeechView: React.FC<TextToSpeechViewProps> = ({
  voices,
  selectedVoice,
  onSelectVoice,
  settings,
  activeProject,
  onProjectSaved,
  onHistoryUpdated,
}) => {
  const [subMode, setSubMode] = useState<"single" | "compare" | "batch">("single");
  const [text, setText] = useState(
    "Welcome to VC AI Voice Studio. Enter or paste your script here, choose any local Kokoro voice, and click Generate Speech."
  );
  const [projectTitle, setProjectTitle] = useState("Untitled Project");
  const [language, setLanguage] = useState(settings.default_language || "en-us");
  const [speed, setSpeed] = useState(settings.default_playback_speed || 1.0);
  const [sentencePause, setSentencePause] = useState(0.25);
  const [clausePause, setClausePause] = useState(0.1);
  const [activePreset, setActivePreset] = useState<string>("");

  const [job, setJob] = useState<JobStatus | null>(null);
  const [result, setResult] = useState<TTSResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Ollama Text Enhancement
  const [enhanceMode, setEnhanceMode] = useState("natural");
  const [enhancing, setEnhancing] = useState(false);
  const [enhancedPreview, setEnhancedPreview] = useState<string | null>(null);

  // Whisper Import
  const [transcribing, setTranscribing] = useState(false);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const txtInputRef = useRef<HTMLInputElement | null>(null);
  const batchInputRef = useRef<HTMLInputElement | null>(null);

  // Voice Compare
  const [compareVoicesList, setCompareVoicesList] = useState<string[]>(["af_heart", "am_adam", "bf_emma"]);
  const [comparing, setComparing] = useState(false);
  const [compareResults, setCompareResults] = useState<
    { voice_id: string; job_id: string; duration_seconds: number }[]
  >([]);

  // Batch Generation
  const [batchFiles, setBatchFiles] = useState<{ filename: string; text: string }[]>([]);
  const [batchFormat, setBatchFormat] = useState<"wav" | "mp3" | "flac">(
    settings.default_output_format || "wav"
  );
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchResults, setBatchResults] = useState<
    { filename: string; status: string; exported_path?: string; duration_seconds?: number; error?: string }[]
  >([]);

  useEffect(() => {
    if (activeProject) {
      setProjectTitle(activeProject.title);
      setText(activeProject.text);
      onSelectVoice(activeProject.voice_id);
      setLanguage(activeProject.language);
      setSpeed(activeProject.speed);
      setSentencePause(activeProject.sentence_pause);
      setClausePause(activeProject.clause_pause);
      setActivePreset(activeProject.preset || "");
    }
  }, [activeProject]);

  // Auto-sync language when voice changes
  useEffect(() => {
    const v = voices.find((x) => x.id === selectedVoice);
    if (v) setLanguage(v.language);
  }, [selectedVoice, voices]);

  const stats = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    return { chars: text.length, words };
  }, [text]);

  const applyPreset = (presetId: string) => {
    setActivePreset(presetId);
    const p = VOICE_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    if (voices.some((v) => v.id === p.voice_id)) {
      onSelectVoice(p.voice_id);
    }
    setSpeed(p.speed);
    setSentencePause(p.sentence_pause);
    setClausePause(p.clause_pause);
  };

  const pollJob = async (jobId: string) => {
    const interval = setInterval(async () => {
      try {
        const st = await api.getJobStatus(jobId);
        setJob(st);
        if (st.status === "completed") {
          clearInterval(interval);
          if (st.result) setResult(st.result);
          onHistoryUpdated();
        } else if (st.status === "error" || st.status === "cancelled") {
          clearInterval(interval);
          if (st.error) setError(st.error);
        }
      } catch (err: unknown) {
        clearInterval(interval);
        setError(err instanceof Error ? err.message : "Failed to poll job status");
      }
    }, 350);
  };

  const handleGenerate = async () => {
    if (!text.trim()) {
      setError("Please enter some text before generating speech.");
      return;
    }
    setError(null);
    setStatusMsg(null);
    try {
      const started = await api.startTTS({
        text,
        voice: selectedVoice,
        speed,
        language,
        sentence_pause: sentencePause,
        clause_pause: clausePause,
        save_chunks: true,
        title: projectTitle || undefined,
        project_id: activeProject?.id,
        source: "tts",
      });
      setJob({
        job_id: started.job_id,
        status: "running",
        current_chunk: 0,
        total_chunks: 1,
        progress: 0,
        message: "Starting synthesis...",
        result: null,
        error: null,
      });
      pollJob(started.job_id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to start generation");
    }
  };

  const handleCancel = async () => {
    if (!job) return;
    try {
      await api.cancelJob(job.job_id);
    } catch {
      // ignore
    }
  };

  const handleImportTxt = async () => {
    if (window.electronAPI?.openTextFile) {
      const files = await window.electronAPI.openTextFile();
      if (files && files.length > 0) {
        setText(files[0].content);
        setProjectTitle(files[0].name.replace(/\.txt$/i, ""));
      }
    } else {
      txtInputRef.current?.click();
    }
  };

  const handleTxtFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    setText(content);
    setProjectTitle(file.name.replace(/\.txt$/i, ""));
    e.target.value = "";
  };

  const handleWhisperUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setTranscribing(true);
    setError(null);
    try {
      const res = await api.transcribeUpload(file, settings.whisper_model_size);
      setText((prev) => (prev.trim() ? `${prev.trim()}\n\n${res.text}` : res.text));
      setStatusMsg(`Transcribed ${file.name} (${res.language}, ${res.duration}s) via Whisper.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Whisper transcription failed");
    } finally {
      setTranscribing(false);
      e.target.value = "";
    }
  };

  const handleEnhance = async () => {
    if (!text.trim()) return;
    setEnhancing(true);
    setError(null);
    try {
      const res = await api.enhanceText(text, enhanceMode, settings.ollama_model);
      setEnhancedPreview(res.enhanced_text);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Text enhancement failed");
    } finally {
      setEnhancing(false);
    }
  };

  const handleSaveProject = async () => {
    setError(null);
    try {
      if (activeProject && activeProject.id) {
        await api.updateProject(activeProject.id, {
          title: projectTitle || "Untitled Project",
          text,
          voice_id: selectedVoice,
          language,
          speed,
          sentence_pause: sentencePause,
          clause_pause: clausePause,
          preset: activePreset || null,
          audio_path: result?.audio_path || activeProject.audio_path,
          duration_seconds: result?.duration_seconds || activeProject.duration_seconds,
        });
      } else {
        await api.createProject({
          title: projectTitle || "Untitled Project",
          text,
          voice_id: selectedVoice,
          language,
          speed,
          sentence_pause: sentencePause,
          clause_pause: clausePause,
          preset: activePreset || null,
          audio_path: result?.audio_path || null,
          duration_seconds: result?.duration_seconds || null,
        });
      }
      setStatusMsg("Project saved locally.");
      onProjectSaved();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save project");
    }
  };

  const handleRunCompare = async () => {
    if (!text.trim() || compareVoicesList.length < 2) return;
    setComparing(true);
    setError(null);
    try {
      const snippet = text.trim().slice(0, 320);
      const res = await api.compareVoices({
        text: snippet,
        voices: compareVoicesList,
        speed,
      });
      setCompareResults(res.comparisons);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Comparison failed");
    } finally {
      setComparing(false);
    }
  };

  const handleBatchFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const loaded = await Promise.all(
      files.map(async (f) => ({ filename: f.name, text: await f.text() }))
    );
    setBatchFiles((prev) => [...prev, ...loaded]);
    e.target.value = "";
  };

  const handleRunBatch = async () => {
    if (!batchFiles.length) return;
    setBatchRunning(true);
    setError(null);
    try {
      const res = await api.batchGenerate({
        items: batchFiles,
        voice: selectedVoice,
        speed,
        language,
        format: batchFormat,
        output_folder: settings.audio_output_folder,
      });
      setBatchResults(res.results);
      onHistoryUpdated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Batch generation failed");
    } finally {
      setBatchRunning(false);
    }
  };

  const isGenerating = job?.status === "running" || job?.status === "pending";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="row-between" style={{ flexWrap: "wrap" }}>
        <div className="row">
          <button
            className={`btn ${subMode === "single" ? "btn-primary" : ""}`}
            onClick={() => setSubMode("single")}
          >
            <FileText size={15} /> Standard TTS
          </button>
          <button
            className={`btn ${subMode === "compare" ? "btn-primary" : ""}`}
            onClick={() => setSubMode("compare")}
          >
            <GitCompare size={15} /> Voice Comparison
          </button>
          <button
            className={`btn ${subMode === "batch" ? "btn-primary" : ""}`}
            onClick={() => setSubMode("batch")}
          >
            <Files size={15} /> Batch TXT
          </button>
        </div>

        <div className="row">
          <input
            className="input"
            style={{ width: 220 }}
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            placeholder="Project title"
          />
          <button className="btn" onClick={handleSaveProject}>
            <Save size={15} /> Save Project
          </button>
        </div>
      </div>

      {error && <div className="banner-err">{error}</div>}
      {statusMsg && (
        <div className="card-subtle" style={{ color: "var(--success)", fontSize: 13 }}>
          {statusMsg}
        </div>
      )}

      {subMode === "batch" ? (
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="row-between">
            <div>
              <h3 style={{ margin: 0 }}>Batch TXT Generation</h3>
              <p className="muted" style={{ margin: "4px 0 0" }}>
                Import multiple .txt documents and generate audio using voice{" "}
                <strong>{selectedVoice}</strong>.
              </p>
            </div>
            <div className="row">
              <input
                ref={batchInputRef}
                type="file"
                accept=".txt,text/plain"
                multiple
                style={{ display: "none" }}
                onChange={handleBatchFilesSelected}
              />
              <button className="btn" onClick={() => batchInputRef.current?.click()}>
                <Upload size={15} /> Add TXT Files
              </button>
              <select
                className="select"
                style={{ width: 100 }}
                value={batchFormat}
                onChange={(e) => setBatchFormat(e.target.value as "wav" | "mp3" | "flac")}
              >
                <option value="wav">WAV</option>
                <option value="mp3">MP3</option>
                <option value="flac">FLAC</option>
              </select>
              <button
                className="btn btn-primary"
                disabled={batchRunning || batchFiles.length === 0}
                onClick={handleRunBatch}
              >
                {batchRunning ? "Generating Batch..." : `Generate (${batchFiles.length})`}
              </button>
            </div>
          </div>

          {batchFiles.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {batchFiles.map((f, idx) => (
                <div key={idx} className="card-subtle row-between" style={{ padding: "8px 12px" }}>
                  <span>
                    <strong>{f.filename}</strong>{" "}
                    <span className="muted">({f.text.length} chars)</span>
                  </span>
                  <button
                    className="btn btn-sm"
                    onClick={() =>
                      setBatchFiles((prev) => prev.filter((_, i) => i !== idx))
                    }
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {batchResults.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <h4 style={{ margin: "6px 0 2px" }}>Batch Output</h4>
              {batchResults.map((r, i) => (
                <div key={i} className="card-subtle row-between" style={{ padding: "8px 12px" }}>
                  <div>
                    <strong>{r.filename}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {r.status === "completed" ? r.exported_path : r.error}
                    </div>
                  </div>
                  <span className="badge">
                    {r.status === "completed" ? `${r.duration_seconds?.toFixed(1)}s` : "ERROR"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="tts-layout">
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
                <div className="row">
                  <input
                    ref={txtInputRef}
                    type="file"
                    accept=".txt,text/plain"
                    style={{ display: "none" }}
                    onChange={handleTxtFileChange}
                  />
                  <button className="btn btn-sm" onClick={handleImportTxt}>
                    <Upload size={13} /> Import TXT
                  </button>
                  <input
                    ref={audioInputRef}
                    type="file"
                    accept="audio/*,.mp3,.wav,.m4a,.flac,.ogg"
                    style={{ display: "none" }}
                    onChange={handleWhisperUpload}
                  />
                  <button
                    className="btn btn-sm"
                    onClick={() => audioInputRef.current?.click()}
                    disabled={transcribing}
                    title="Transcribe audio into text using local Whisper"
                  >
                    <FileAudio size={13} /> {transcribing ? "Transcribing..." : "Whisper Import"}
                  </button>
                </div>
                <div className="row">
                  <button
                    className="btn btn-sm"
                    onClick={async () => {
                      const clip = await navigator.clipboard.readText();
                      if (clip) setText((t) => (t ? `${t}\n${clip}` : clip));
                    }}
                  >
                    Paste
                  </button>
                  <button
                    className="btn btn-sm"
                    onClick={() => navigator.clipboard.writeText(text)}
                  >
                    <Clipboard size={13} /> Copy
                  </button>
                  <button className="btn btn-sm" onClick={() => setText("")}>
                    <Trash2 size={13} /> Clear
                  </button>
                </div>
              </div>

              <textarea
                className="textarea"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Enter or paste unlimited text here. Long documents are automatically chunked while preserving paragraph structure..."
              />

              <div className="row-between" style={{ flexWrap: "wrap", gap: 10 }}>
                <span className="muted">
                  {stats.chars.toLocaleString()} characters • {stats.words.toLocaleString()} words
                </span>

                <div className="row">
                  <select
                    className="select"
                    style={{ width: 175, padding: "5px 9px", fontSize: 12.5 }}
                    value={enhanceMode}
                    onChange={(e) => setEnhanceMode(e.target.value)}
                  >
                    <option value="natural">Enhance: Natural</option>
                    <option value="grammar">Fix Grammar</option>
                    <option value="conversational">Make Conversational</option>
                    <option value="narration">Narration Script</option>
                    <option value="youtube">YouTube Narration</option>
                    <option value="audiobook">Audiobook Script</option>
                    <option value="punctuation">Improve Punctuation</option>
                  </select>
                  <button
                    className="btn btn-sm"
                    onClick={handleEnhance}
                    disabled={enhancing || !text.trim()}
                  >
                    <Sparkles size={13} /> {enhancing ? "Enhancing..." : "Enhance (Ollama)"}
                  </button>
                </div>
              </div>

              {enhancedPreview !== null && (
                <div className="card-subtle" style={{ borderColor: "var(--accent)" }}>
                  <div className="row-between" style={{ marginBottom: 8 }}>
                    <strong>Ollama Suggestion Preview (original unchanged)</strong>
                    <div className="row">
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          setText(enhancedPreview);
                          setEnhancedPreview(null);
                        }}
                      >
                        <Check size={13} /> Apply to Editor
                      </button>
                      <button className="btn btn-sm" onClick={() => setEnhancedPreview(null)}>
                        <X size={13} /> Discard
                      </button>
                    </div>
                  </div>
                  <div style={{ whiteSpace: "pre-wrap", fontSize: 13 }}>{enhancedPreview}</div>
                </div>
              )}
            </div>

            {subMode === "compare" ? (
              <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div className="row-between">
                  <div>
                    <h3 style={{ margin: 0, fontSize: 15 }}>Voice Comparison</h3>
                    <span className="muted">
                      Select 2–6 voices to preview on the first ~320 characters of your text.
                    </span>
                  </div>
                  <button
                    className="btn btn-primary"
                    onClick={handleRunCompare}
                    disabled={comparing || compareVoicesList.length < 2}
                  >
                    {comparing ? "Generating Previews..." : "Compare Selected Voices"}
                  </button>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {voices.slice(0, 24).map((v) => {
                    const active = compareVoicesList.includes(v.id);
                    return (
                      <button
                        key={v.id}
                        className={`btn btn-sm ${active ? "btn-primary" : ""}`}
                        onClick={() =>
                          setCompareVoicesList((prev) =>
                            active
                              ? prev.filter((x) => x !== v.id)
                              : prev.length < 6
                                ? [...prev, v.id]
                                : prev
                          )
                        }
                      >
                        {v.name} ({v.accent.split(" ")[0]})
                      </button>
                    );
                  })}
                </div>

                {compareResults.length > 0 && (
                  <div className="grid-2">
                    {compareResults.map((c) => (
                      <div key={c.voice_id} className="card-subtle">
                        <div className="row-between" style={{ marginBottom: 8 }}>
                          <strong>{c.voice_id}</strong>
                          <button
                            className="btn btn-sm btn-primary"
                            onClick={() => {
                              onSelectVoice(c.voice_id);
                              setSubMode("single");
                            }}
                          >
                            Use Voice
                          </button>
                        </div>
                        <audio controls src={api.getJobAudioUrl(c.job_id)} style={{ width: "100%" }} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <>
                {isGenerating && job && (
                  <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div className="row-between">
                      <strong>{job.message}</strong>
                      <div className="row">
                        <span className="muted">{job.progress}%</span>
                        <button className="btn btn-sm btn-danger" onClick={handleCancel}>
                          Cancel
                        </button>
                      </div>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${job.progress}%` }} />
                    </div>
                  </div>
                )}

                {result && (
                  <AudioPlayer
                    src={api.getJobAudioUrl(result.job_id)}
                    jobId={result.job_id}
                    waveform={result.waveform}
                    defaultTitle={projectTitle || "voice_studio_audio"}
                    defaultFormat={settings.default_output_format}
                    defaultFolder={settings.audio_output_folder}
                    chunks={result.chunks}
                  />
                )}
              </>
            )}
          </div>

          {/* Right Settings Panel */}
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label className="label">Preset</label>
              <select
                className="select"
                value={activePreset}
                onChange={(e) => applyPreset(e.target.value)}
              >
                <option value="">Custom Settings</option>
                {VOICE_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Voice ({voices.length} available)</label>
              <select
                className="select"
                value={selectedVoice}
                onChange={(e) => onSelectVoice(e.target.value)}
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.is_favorite ? "★ " : ""}
                    {v.name} — {v.accent} ({v.gender})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Language</label>
              <select
                className="select"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                <option value="en-us">English (US)</option>
                <option value="en-gb">English (UK)</option>
                <option value="hi">Hindi</option>
                <option value="es">Spanish</option>
                <option value="fr-fr">French</option>
                <option value="it">Italian</option>
                <option value="ja">Japanese</option>
                <option value="pt-br">Portuguese (BR)</option>
                <option value="cmn">Mandarin Chinese</option>
              </select>
            </div>

            <div>
              <div className="row-between">
                <label className="label">Speech Speed</label>
                <span className="muted">{speed.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.05}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                style={{ width: "100%" }}
              />
            </div>

            <div>
              <div className="row-between">
                <label className="label">Sentence Pause</label>
                <span className="muted">{sentencePause.toFixed(2)}s</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={1.0}
                step={0.05}
                value={sentencePause}
                onChange={(e) => setSentencePause(Number(e.target.value))}
                style={{ width: "100%" }}
              />
            </div>

            <div>
              <div className="row-between">
                <label className="label">Clause Pause</label>
                <span className="muted">{clausePause.toFixed(2)}s</span>
              </div>
              <input
                type="range"
                min={0.02}
                max={0.5}
                step={0.02}
                value={clausePause}
                onChange={(e) => setClausePause(Number(e.target.value))}
                style={{ width: "100%" }}
              />
            </div>

            {subMode === "single" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
                <button
                  className="btn btn-primary"
                  style={{ padding: "11px 16px", fontSize: 14 }}
                  onClick={handleGenerate}
                  disabled={isGenerating || !text.trim() || voices.length === 0}
                >
                  <Play size={16} />
                  {isGenerating ? "Generating..." : "Generate Speech"}
                </button>
                {result && !isGenerating && (
                  <button className="btn" onClick={handleGenerate}>
                    <RefreshCw size={14} /> Regenerate Speech
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
