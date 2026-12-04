export type NavTab =
  | "dashboard"
  | "tts"
  | "prompt"
  | "voices"
  | "projects"
  | "history"
  | "models"
  | "settings"
  | "about";

export interface VoiceInfo {
  id: string;
  name: string;
  language: string;
  language_label: string;
  accent: string;
  gender: string;
  description: string;
  is_favorite?: boolean;
}

export interface ChunkRecord {
  index: number;
  text: string;
  duration_seconds: number;
  audio_path: string | null;
}

export interface TTSResult {
  job_id: string;
  audio_path: string;
  sample_rate: number;
  duration_seconds: number;
  waveform: number[];
  chunks: ChunkRecord[];
  voice: string;
  language: string;
  speed: number;
}

export interface JobStatus {
  job_id: string;
  status: "pending" | "running" | "completed" | "cancelled" | "error";
  current_chunk: number;
  total_chunks: number;
  progress: number;
  message: string;
  result: TTSResult | null;
  error: string | null;
}

export interface PromptInterpretation {
  voice_id: string;
  voice_name: string;
  language: string;
  accent: string;
  gender: string;
  speed: number;
  sentence_pause: number;
  clause_pause: number;
  reasoning: string;
  limitations: string;
  model_used: string;
}

export interface AudioProject {
  id: string;
  title: string;
  text: string;
  voice_id: string;
  language: string;
  speed: number;
  sentence_pause: number;
  clause_pause: number;
  preset: string | null;
  audio_path: string | null;
  duration_seconds: number | null;
  created_at: string;
  updated_at: string;
}

export interface HistoryItem {
  id: string;
  project_id: string | null;
  title: string;
  text_preview: string;
  full_text: string;
  voice_id: string;
  language: string;
  speed: number;
  audio_path: string;
  chunks: ChunkRecord[];
  duration_seconds: number;
  format: string;
  source: string;
  created_at: string;
}

export interface AppSettings {
  default_voice: string;
  default_language: string;
  default_output_format: "wav" | "mp3" | "flac";
  audio_output_folder: string;
  default_playback_speed: number;
  theme: "dark" | "light";
  python_environment: string;
  kokoro_model_path: string;
  kokoro_voices_path: string;
  ollama_endpoint: string;
  ollama_model: string;
  whisper_model_size: string;
  hardware_acceleration: "auto" | "cpu";
  audio_quality: "standard" | "high";
  launch_minimized: boolean;
  auto_save_history: boolean;
}

export interface ModelsStatus {
  kokoro: {
    ready: boolean;
    message: string;
    model_path: string;
    model_size_mb: number;
    voices_path: string;
    voices_size_mb: number;
    voices_count: number;
    loaded_in_memory: boolean;
  };
  ollama: {
    running: boolean;
    endpoint: string;
    models: { name: string; size: number; modified_at: string }[];
    error: string | null;
  };
  whisper: {
    available: boolean;
    message: string;
    model_size: string;
  };
  hardware: {
    onnx_providers: string[];
    gpu_available: boolean;
    mode: string;
  };
  dependencies: Record<string, boolean>;
  warnings: string[];
}

export interface VoicePreset {
  id: string;
  name: string;
  description: string;
  voice_id: string;
  speed: number;
  sentence_pause: number;
  clause_pause: number;
}
