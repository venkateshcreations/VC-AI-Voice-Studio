import type {
  AppSettings,
  AudioProject,
  HistoryItem,
  JobStatus,
  ModelsStatus,
  PromptInterpretation,
  VoiceInfo,
} from "./types";

declare global {
  interface Window {
    electronAPI?: {
      getBackendUrl: () => Promise<string>;
      openTextFile: () => Promise<{ name: string; content: string }[] | null>;
      chooseFolder: () => Promise<string | null>;
      chooseFile: (filters?: { name: string; extensions: string[] }[]) => Promise<string | null>;
      openPathInExplorer: (path: string) => Promise<void>;
    };
  }
}

let cachedBaseUrl = "http://127.0.0.1:8765";

export async function initApiBaseUrl(): Promise<string> {
  if (window.electronAPI?.getBackendUrl) {
    cachedBaseUrl = await window.electronAPI.getBackendUrl();
  }
  return cachedBaseUrl;
}

export function getApiBaseUrl(): string {
  return cachedBaseUrl;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${cachedBaseUrl}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      detail = data.detail || data.error || detail;
    } catch {
      // ignore non-json error
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  health: () => request<{ status: string; app: string; version: string }>("/api/health"),

  getVoices: () =>
    request<{ configured: boolean; error: string | null; voices: VoiceInfo[] }>("/api/voices"),

  toggleFavoriteVoice: (voiceId: string) =>
    request<{ voice_id: string; is_favorite: boolean }>(`/api/voices/${voiceId}/favorite`, {
      method: "POST",
    }),

  getVoicePreviewUrl: (voiceId: string) => `${cachedBaseUrl}/api/voices/${voiceId}/preview`,

  startTTS: (payload: {
    text: string;
    voice: string;
    speed: number;
    language?: string;
    sentence_pause: number;
    clause_pause: number;
    save_chunks?: boolean;
    title?: string;
    project_id?: string;
    source?: string;
  }) => request<{ job_id: string; status: string }>("/api/tts/generate", {
    method: "POST",
    body: JSON.stringify(payload),
  }),

  getJobStatus: (jobId: string) => request<JobStatus>(`/api/tts/jobs/${jobId}`),

  cancelJob: (jobId: string) =>
    request<{ job_id: string; cancelled: boolean }>(`/api/tts/jobs/${jobId}/cancel`, {
      method: "POST",
    }),

  getJobAudioUrl: (jobId: string) => `${cachedBaseUrl}/api/tts/audio/${jobId}`,

  getAudioFileUrl: (path: string) =>
    `${cachedBaseUrl}/api/tts/audio-file?path=${encodeURIComponent(path)}`,

  getChunkAudioUrl: (jobId: string, chunkIndex: number) =>
    `${cachedBaseUrl}/api/tts/chunks/${jobId}/${chunkIndex}`,

  exportAudio: (payload: {
    job_id?: string;
    source_audio_path?: string;
    filename: string;
    format: "wav" | "mp3" | "flac";
    output_folder?: string;
  }) =>
    request<{ exported_path: string; filename: string; format: string }>("/api/tts/export", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  compareVoices: (payload: { text: string; voices: string[]; speed: number }) =>
    request<{
      comparisons: {
        voice_id: string;
        job_id: string;
        duration_seconds: number;
        waveform: number[];
      }[];
    }>("/api/tts/compare", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  batchGenerate: (payload: {
    items: { filename: string; text: string }[];
    voice: string;
    speed: number;
    language?: string;
    format: "wav" | "mp3" | "flac";
    output_folder?: string;
  }) =>
    request<{
      results: {
        filename: string;
        status: string;
        exported_path?: string;
        duration_seconds?: number;
        job_id?: string;
        error?: string;
      }[];
      output_folder: string;
    }>("/api/tts/batch", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  interpretPrompt: (prompt: string, model?: string) =>
    request<PromptInterpretation>("/api/prompt/interpret", {
      method: "POST",
      body: JSON.stringify({ prompt, model }),
    }),

  enhanceText: (text: string, mode: string, model?: string) =>
    request<{ enhanced_text: string; mode: string; model_used: string }>("/api/prompt/enhance", {
      method: "POST",
      body: JSON.stringify({ text, mode, model }),
    }),

  listProjects: () => request<{ projects: AudioProject[] }>("/api/projects"),

  createProject: (payload: Partial<AudioProject> & { title: string }) =>
    request<AudioProject>("/api/projects", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateProject: (id: string, patch: Partial<AudioProject>) =>
    request<AudioProject>(`/api/projects/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  deleteProject: (id: string) =>
    request<{ deleted: boolean }>(`/api/projects/${id}`, { method: "DELETE" }),

  listHistory: () => request<{ history: HistoryItem[] }>("/api/history"),

  deleteHistory: (id: string) =>
    request<{ deleted: boolean }>(`/api/history/${id}`, { method: "DELETE" }),

  clearHistory: () => request<{ cleared: boolean }>("/api/history", { method: "DELETE" }),

  getModelsStatus: () => request<ModelsStatus>("/api/models/status"),

  autoDetectModels: () =>
    request<{ found_model: string; found_voices: string; settings: AppSettings }>(
      "/api/models/auto-detect",
      { method: "POST" }
    ),

  unloadModels: () => request<{ unloaded: boolean }>("/api/models/unload", { method: "POST" }),

  getSettings: () => request<AppSettings>("/api/settings"),

  updateSettings: (patch: Partial<AppSettings>) =>
    request<AppSettings>("/api/settings", {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  transcribeUpload: (file: File, modelSize?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (modelSize) form.append("model_size", modelSize);
    return request<{
      text: string;
      language: string;
      duration: number;
      model_size: string;
    }>("/api/whisper/transcribe-upload", {
      method: "POST",
      body: form,
    });
  },
};
