import React, { useState } from "react";
import { AlertTriangle, Play, Sparkles, Volume2 } from "lucide-react";
import { api } from "../api";
import { AudioPlayer } from "../components/AudioPlayer";
import type {
  AppSettings,
  JobStatus,
  PromptInterpretation,
  TTSResult,
} from "../types";

interface PromptToSpeechViewProps {
  settings: AppSettings;
  ollamaRunning: boolean;
  onHistoryUpdated: () => void;
}

const PROMPT_EXAMPLES = [
  "A deep cinematic male narrator with a serious documentary tone.",
  "A friendly Indian English female voice.",
  "A calm and soothing storytelling voice.",
  "An energetic YouTube presenter.",
  "A professional corporate advertisement voice.",
  "An elderly storyteller with a warm voice.",
  "A motivational speaker with powerful delivery.",
  "A soft-spoken educational instructor.",
  "A dramatic audiobook narrator.",
];

export const PromptToSpeechView: React.FC<PromptToSpeechViewProps> = ({
  settings,
  ollamaRunning,
  onHistoryUpdated,
}) => {
  const [prompt, setPrompt] = useState(PROMPT_EXAMPLES[0]);
  const [scriptText, setScriptText] = useState(
    "In a world shaped by quiet breakthroughs, the most powerful tools are the ones that run right on your own machine—private, fast, and entirely yours."
  );
  const [interpreting, setInterpreting] = useState(false);
  const [rec, setRec] = useState<PromptInterpretation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [job, setJob] = useState<JobStatus | null>(null);
  const [result, setResult] = useState<TTSResult | null>(null);

  const handleInterpret = async () => {
    if (!prompt.trim()) return;
    setInterpreting(true);
    setError(null);
    try {
      const data = await api.interpretPrompt(prompt, settings.ollama_model);
      setRec(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to interpret prompt");
    } finally {
      setInterpreting(false);
    }
  };

  const handleGenerate = async () => {
    if (!rec || !scriptText.trim()) return;
    setError(null);
    try {
      const started = await api.startTTS({
        text: scriptText,
        voice: rec.voice_id,
        speed: rec.speed,
        language: rec.language,
        sentence_pause: rec.sentence_pause,
        clause_pause: rec.clause_pause,
        save_chunks: true,
        title: `Prompt: ${prompt.slice(0, 32)}`,
        source: "prompt",
      });

      const poll = setInterval(async () => {
        try {
          const st = await api.getJobStatus(started.job_id);
          setJob(st);
          if (st.status === "completed") {
            clearInterval(poll);
            if (st.result) setResult(st.result);
            onHistoryUpdated();
          } else if (st.status === "error" || st.status === "cancelled") {
            clearInterval(poll);
            if (st.error) setError(st.error);
          }
        } catch {
          clearInterval(poll);
        }
      }, 350);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to start generation");
    }
  };

  const isGenerating = job?.status === "running" || job?.status === "pending";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {!ollamaRunning && (
        <div className="banner-warn">
          Local Ollama is currently offline. Start Ollama (<code>ollama serve</code>) or check your
          endpoint in Model Manager / Settings to use Prompt-to-Speech.
        </div>
      )}

      {error && <div className="banner-err">{error}</div>}

      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label className="label">1. Describe the Voice &amp; Delivery Style</label>
        <div className="row" style={{ alignItems: "stretch" }}>
          <input
            className="input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g., A deep cinematic male narrator with a serious documentary tone"
          />
          <button
            className="btn btn-primary"
            onClick={handleInterpret}
            disabled={interpreting || !prompt.trim()}
            style={{ whiteSpace: "nowrap" }}
          >
            <Sparkles size={15} />
            {interpreting ? "Analyzing..." : "Match Voice (Ollama)"}
          </button>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {PROMPT_EXAMPLES.map((ex, i) => (
            <button
              key={i}
              className="btn btn-sm"
              onClick={() => setPrompt(ex)}
              style={{ fontSize: 11.5 }}
            >
              {ex}
            </button>
          ))}
        </div>
      </div>

      {rec && (
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="row-between" style={{ flexWrap: "wrap", gap: 10 }}>
            <div>
              <span className="badge badge-accent">Recommended Kokoro Voice</span>
              <h3 style={{ margin: "6px 0 2px", fontSize: 17 }}>
                {rec.voice_name} ({rec.voice_id})
              </h3>
              <div className="muted">
                {rec.accent} • {rec.gender} • Speed {rec.speed}x • Sentence Pause{" "}
                {rec.sentence_pause}s
              </div>
            </div>

            <div className="row">
              <Volume2 size={16} color="var(--accent)" />
              <audio controls src={api.getVoicePreviewUrl(rec.voice_id)} />
            </div>
          </div>

          <div className="card-subtle" style={{ fontSize: 13 }}>
            <strong>Why this match:</strong> {rec.reasoning}
            <div className="muted" style={{ marginTop: 4, fontSize: 11.5 }}>
              Interpreted locally by Ollama ({rec.model_used})
            </div>
          </div>

          {rec.limitations && (
            <div className="banner-warn row" style={{ alignItems: "flex-start" }}>
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Engine Capability Note:</strong> {rec.limitations}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label className="label">2. Script to Speak</label>
        <textarea
          className="textarea"
          style={{ minHeight: 160 }}
          value={scriptText}
          onChange={(e) => setScriptText(e.target.value)}
          placeholder="Enter the text to be spoken with the matched voice..."
        />
        <div className="row-between">
          <span className="muted">
            {rec
              ? `Using ${rec.voice_id} at ${rec.speed}x speed`
              : "Analyze a voice prompt above first"}
          </span>
          <button
            className="btn btn-primary"
            disabled={!rec || isGenerating || !scriptText.trim()}
            onClick={handleGenerate}
          >
            <Play size={15} />
            {isGenerating ? `Generating (${job?.progress || 0}%)...` : "Generate Speech"}
          </button>
        </div>
      </div>

      {result && (
        <AudioPlayer
          src={api.getJobAudioUrl(result.job_id)}
          jobId={result.job_id}
          waveform={result.waveform}
          defaultTitle="prompt_to_speech"
          defaultFormat={settings.default_output_format}
          defaultFolder={settings.audio_output_folder}
          chunks={result.chunks}
        />
      )}
    </div>
  );
};
