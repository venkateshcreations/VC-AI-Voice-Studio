import React, { useEffect, useRef, useState } from "react";
import { Download, FolderOpen, Pause, Play, Square, Volume2, VolumeX } from "lucide-react";
import { api } from "../api";
import type { ChunkRecord } from "../types";

interface AudioPlayerProps {
  src: string;
  jobId?: string;
  waveform?: number[];
  defaultTitle?: string;
  defaultFormat?: "wav" | "mp3" | "flac";
  defaultFolder?: string;
  chunks?: ChunkRecord[];
  onExportSuccess?: (exportedPath: string) => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  src,
  jobId,
  waveform = [],
  defaultTitle = "voice_studio_audio",
  defaultFormat = "wav",
  defaultFolder = "",
  chunks = [],
  onExportSuccess,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);

  const [filename, setFilename] = useState(defaultTitle);
  const [format, setFormat] = useState<"wav" | "mp3" | "flac">(defaultFormat);
  const [outputFolder, setOutputFolder] = useState(defaultFolder);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [exportErr, setExportErr] = useState<string | null>(null);
  const [showChunks, setShowChunks] = useState(false);

  useEffect(() => {
    setFilename(defaultTitle);
  }, [defaultTitle]);

  useEffect(() => {
    if (defaultFolder) setOutputFolder(defaultFolder);
  }, [defaultFolder]);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setExportMsg(null);
    setExportErr(null);
  }, [src]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = muted ? 0 : volume;
  }, [volume, muted]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setPlaying(true);
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  const stop = () => {
    const el = audioRef.current;
    if (!el) return;
    el.pause();
    el.currentTime = 0;
    setCurrentTime(0);
    setPlaying(false);
  };

  const handleSeekClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = audioRef.current;
    if (!el || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    el.currentTime = ratio * duration;
    setCurrentTime(el.currentTime);
  };

  const bars = waveform.length > 0 ? waveform : Array.from({ length: 80 }, () => 0.35);
  const progressRatio = duration > 0 ? currentTime / duration : 0;

  const handleChooseFolder = async () => {
    if (window.electronAPI?.chooseFolder) {
      const picked = await window.electronAPI.chooseFolder();
      if (picked) setOutputFolder(picked);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setExportErr(null);
    setExportMsg(null);
    try {
      const res = await api.exportAudio({
        job_id: jobId,
        source_audio_path: jobId ? undefined : src,
        filename: filename || "voice_studio_audio",
        format,
        output_folder: outputFolder || undefined,
      });
      setExportMsg(`Saved: ${res.exported_path}`);
      onExportSuccess?.(res.exported_path);
    } catch (err: unknown) {
      setExportErr(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <audio
        ref={audioRef}
        src={src}
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
        onEnded={() => setPlaying(false)}
      />

      <div className="row-between">
        <div className="row">
          <button className="btn btn-primary" onClick={togglePlay}>
            {playing ? <Pause size={16} /> : <Play size={16} />}
            {playing ? "Pause" : currentTime > 0 ? "Resume" : "Play"}
          </button>
          <button className="btn" onClick={stop} title="Stop">
            <Square size={14} /> Stop
          </button>
          <span className="muted" style={{ fontVariantNumeric: "tabular-nums", marginLeft: 4 }}>
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>

        <div className="row">
          <select
            className="select"
            style={{ width: 84, padding: "5px 8px" }}
            value={playbackRate}
            onChange={(e) => setPlaybackRate(Number(e.target.value))}
            title="Playback Speed"
          >
            <option value={0.75}>0.75x</option>
            <option value={1}>1.0x</option>
            <option value={1.25}>1.25x</option>
            <option value={1.5}>1.5x</option>
            <option value={2}>2.0x</option>
          </select>

          <button className="btn btn-sm" onClick={() => setMuted((m) => !m)} title="Mute/Unmute">
            {muted || volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => {
              setMuted(false);
              setVolume(Number(e.target.value));
            }}
            style={{ width: 80 }}
            title="Volume"
          />
        </div>
      </div>

      <div className="waveform-box" onClick={handleSeekClick} title="Click anywhere on waveform to seek">
        {bars.map((amp, i) => {
          const played = i / bars.length <= progressRatio;
          const heightPct = Math.max(12, Math.round(amp * 100));
          return (
            <div
              key={i}
              className={`wave-bar ${played ? "played" : ""}`}
              style={{ height: `${heightPct}%` }}
            />
          );
        })}
      </div>

      <div
        className="card-subtle"
        style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}
      >
        <div style={{ flex: "1 1 180px" }}>
          <label className="label">File Name</label>
          <input
            className="input"
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            placeholder="my_narration"
          />
        </div>
        <div style={{ width: 105 }}>
          <label className="label">Format</label>
          <select
            className="select"
            value={format}
            onChange={(e) => setFormat(e.target.value as "wav" | "mp3" | "flac")}
          >
            <option value="wav">WAV</option>
            <option value="mp3">MP3</option>
            <option value="flac">FLAC</option>
          </select>
        </div>
        <div style={{ flex: "1 1 210px" }}>
          <label className="label">Output Folder</label>
          <div className="row" style={{ gap: 6 }}>
            <input
              className="input"
              value={outputFolder}
              onChange={(e) => setOutputFolder(e.target.value)}
              placeholder="Documents/LocalAIStudio/GeneratedAudio"
            />
            {window.electronAPI?.chooseFolder && (
              <button className="btn" onClick={handleChooseFolder} title="Choose folder">
                <FolderOpen size={15} />
              </button>
            )}
          </div>
        </div>
        <button className="btn btn-primary" onClick={handleExport} disabled={exporting}>
          <Download size={15} />
          {exporting ? "Exporting..." : "Download"}
        </button>
      </div>

      {exportMsg && (
        <div className="row-between" style={{ fontSize: 12.5, color: "var(--success)" }}>
          <span>{exportMsg}</span>
          {window.electronAPI?.openPathInExplorer && (
            <button
              className="btn btn-sm"
              onClick={() =>
                window.electronAPI?.openPathInExplorer(exportMsg.replace("Saved: ", ""))
              }
            >
              Show in Folder
            </button>
          )}
        </div>
      )}
      {exportErr && <div className="banner-err">{exportErr}</div>}

      {jobId && chunks.length > 1 && (
        <div>
          <button className="btn btn-sm" onClick={() => setShowChunks((s) => !s)}>
            {showChunks ? "Hide" : "Export"} Individual Chunks ({chunks.length})
          </button>
          {showChunks && (
            <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
              {chunks.map((c) => (
                <div
                  key={c.index}
                  className="row-between card-subtle"
                  style={{ padding: "8px 12px" }}
                >
                  <div style={{ fontSize: 12.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "70%" }}>
                    <strong>Chunk {c.index + 1}:</strong> {c.text}
                  </div>
                  <div className="row">
                    <span className="muted">{c.duration_seconds.toFixed(1)}s</span>
                    <a
                      className="btn btn-sm"
                      href={api.getChunkAudioUrl(jobId, c.index)}
                      download={`chunk_${c.index + 1}.wav`}
                    >
                      <Download size={13} /> WAV
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
