import React from "react";
import { Award, ExternalLink, Lock, ShieldCheck, Sparkles, UserCheck } from "lucide-react";

export const AboutView: React.FC = () => {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 860 }}>
      <div
        className="card"
        style={{
          background:
            "linear-gradient(145deg, rgba(99,102,241,0.22) 0%, rgba(236,72,153,0.12) 55%, rgba(14,165,233,0.12) 100%)",
        }}
      >
        <div className="row" style={{ gap: 14 }}>
          <img
            src="./logo.png"
            alt="VC - AI Voice Studio"
            style={{ width: 52, height: 52, borderRadius: 12 }}
          />
          <div>
            <h2 style={{ margin: "0 0 4px", fontSize: 22 }}>VC - AI Voice Studio</h2>
            <p className="muted" style={{ margin: 0 }}>
              Your Private AI Voice Generation Studio — Version 1.0.0 (MIT License)
            </p>
          </div>
        </div>
        <p style={{ marginTop: 14, marginBottom: 0 }}>
          VC - AI Voice Studio is a free, open-source, 100% offline-first Windows desktop
          application for natural text-to-speech, prompt-driven voice matching, and audio
          production. All text, prompts, models, and generated audio stay strictly on your local
          computer.
        </p>
      </div>

      {/* Creator Card */}
      <div className="card card-interactive">
        <div className="row-between" style={{ flexWrap: "wrap", gap: 14 }}>
          <div className="row" style={{ gap: 14 }}>
            <div className="icon-3d icon-3d-lg c-fuchsia">
              <Award size={20} />
            </div>
            <div>
              <div className="muted" style={{ fontSize: 11.5, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                Created by
              </div>
              <h3 style={{ margin: "2px 0 4px", fontSize: 18 }}>Venkatesh Ammireddy</h3>
              <div className="muted" style={{ fontSize: 13 }}>
                Creative UX Director · AI-Native UX Architect · Design Director
              </div>
            </div>
          </div>

          <a
            href="https://venkateshcreations.github.io/portfolio/"
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary"
            style={{ textDecoration: "none" }}
          >
            <ExternalLink size={15} /> Visit Portfolio
          </a>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="row" style={{ marginBottom: 10 }}>
            <div className="icon-3d c-emerald">
              <ShieldCheck size={16} />
            </div>
            <h3 style={{ margin: 0, fontSize: 15 }}>Privacy &amp; Architecture</h3>
          </div>
          <ul className="muted" style={{ margin: 0, paddingLeft: 20, lineHeight: 1.85 }}>
            <li>Zero cloud servers, zero accounts, zero API keys, and zero telemetry.</li>
            <li>Primary TTS: Kokoro v1.0 ONNX (54 local voices, Apache-2.0).</li>
            <li>Prompt-to-Speech &amp; Text Enhancement: Local Ollama LLM.</li>
            <li>Optional Speech-to-Text: Local faster-whisper (MIT).</li>
            <li>Audio Export: WAV, FLAC (soundfile), and MP3 (PyAV / libmp3lame).</li>
          </ul>
        </div>

        <div className="card">
          <div className="row" style={{ marginBottom: 10 }}>
            <div className="icon-3d c-amber">
              <Sparkles size={16} />
            </div>
            <h3 style={{ margin: 0, fontSize: 15 }}>Design Philosophy</h3>
          </div>
          <ul className="muted" style={{ margin: 0, paddingLeft: 20, lineHeight: 1.85 }}>
            <li>
              <Lock size={12} style={{ marginRight: 5 }} />
              Private by default — your scripts and audio never leave your PC.
            </li>
            <li>
              <UserCheck size={12} style={{ marginRight: 5 }} />
              Honest AI controls — only real, supported voice capabilities are exposed.
            </li>
            <li>Lightweight local execution with responsive background workers.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

