import React, { useMemo, useState } from "react";
import { Check, Search, Star, Volume2 } from "lucide-react";
import { api } from "../api";
import type { VoiceInfo } from "../types";

interface VoiceLibraryViewProps {
  voices: VoiceInfo[];
  selectedVoice: string;
  onSelectVoice: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onUseInTTS: (id: string) => void;
}

export const VoiceLibraryView: React.FC<VoiceLibraryViewProps> = ({
  voices,
  selectedVoice,
  onSelectVoice,
  onToggleFavorite,
  onUseInTTS,
}) => {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [previewingId, setPreviewingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return voices.filter((v) => {
      if (category === "favorites" && !v.is_favorite) return false;
      if (category === "male" && v.gender !== "Male") return false;
      if (category === "female" && v.gender !== "Female") return false;
      if (category === "american" && v.accent !== "American English") return false;
      if (category === "british" && v.accent !== "British English") return false;
      if (category === "hindi" && v.language !== "hi") return false;
      if (
        category === "other" &&
        (v.accent === "American English" ||
          v.accent === "British English" ||
          v.language === "hi")
      ) {
        return false;
      }
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.id.toLowerCase().includes(q) ||
        v.accent.toLowerCase().includes(q) ||
        v.language_label.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q)
      );
    });
  }, [voices, search, category]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="card row-between" style={{ flexWrap: "wrap", gap: 12 }}>
        <div style={{ position: "relative", flex: "1 1 240px" }}>
          <Search
            size={15}
            style={{ position: "absolute", left: 11, top: 11, color: "var(--text-muted)" }}
          />
          <input
            className="input"
            style={{ paddingLeft: 34 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search voices by name, ID, accent, or language..."
          />
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {[
            ["all", `All (${voices.length})`],
            ["favorites", "Favorites"],
            ["female", "Female"],
            ["male", "Male"],
            ["american", "American English"],
            ["british", "British English"],
            ["hindi", "Hindi"],
            ["other", "Other Languages"],
          ].map(([key, label]) => (
            <button
              key={key}
              className={`btn btn-sm ${category === key ? "btn-primary" : ""}`}
              onClick={() => setCategory(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card muted">No voices match your current filter.</div>
      ) : (
        <div className="grid-3">
          {filtered.map((v) => {
            const isSelected = v.id === selectedVoice;
            return (
              <div
                key={v.id}
                className="card card-interactive"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  borderColor: isSelected ? "var(--accent)" : undefined,
                }}
              >
                <div className="row-between">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{v.name}</div>
                    <div className="muted" style={{ fontSize: 11.5 }}>
                      ID: <code>{v.id}</code>
                    </div>
                  </div>
                  <button
                    className="btn btn-sm"
                    onClick={() => onToggleFavorite(v.id)}
                    title="Toggle Favorite"
                  >
                    <Star
                      size={14}
                      fill={v.is_favorite ? "var(--warning)" : "none"}
                      color={v.is_favorite ? "var(--warning)" : "var(--text-secondary)"}
                    />
                  </button>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                  <span className="badge">{v.accent}</span>
                  <span className="badge">{v.gender}</span>
                  <span className="badge">{v.language}</span>
                </div>

                <p className="muted" style={{ margin: 0, flex: 1, fontSize: 12.5 }}>
                  {v.description}
                </p>

                {previewingId === v.id && (
                  <audio
                    autoPlay
                    controls
                    src={api.getVoicePreviewUrl(v.id)}
                    style={{ width: "100%", height: 34 }}
                  />
                )}

                <div className="row-between" style={{ marginTop: 4 }}>
                  <button
                    className="btn btn-sm"
                    onClick={() => setPreviewingId(previewingId === v.id ? null : v.id)}
                  >
                    <Volume2 size={13} /> Preview
                  </button>
                  <button
                    className={`btn btn-sm ${isSelected ? "btn-primary" : ""}`}
                    onClick={() => {
                      onSelectVoice(v.id);
                      onUseInTTS(v.id);
                    }}
                  >
                    <Check size={13} /> {isSelected ? "Selected" : "Select Voice"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
