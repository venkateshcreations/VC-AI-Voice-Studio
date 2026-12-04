// Subtle scroll & pointer parallax for 3D background layers
const parallaxEls = document.querySelectorAll(".parallax-bg");

function updateParallax() {
  const scrollY = window.scrollY;
  parallaxEls.forEach((el) => {
    const section = el.parentElement;
    if (!section) return;
    const rect = section.getBoundingClientRect();
    const speed = parseFloat(el.dataset.speed || "0.22");
    const offset = (rect.top + scrollY * 0) * speed;
    el.style.transform = `translate3d(0, ${Math.round(-offset * 0.45)}px, 0) scale(1.06)`;
  });
}

window.addEventListener("scroll", () => requestAnimationFrame(updateParallax), { passive: true });
updateParallax();

// Interactive Screenshot Gallery
const GALLERY_DATA = {
  dashboard: {
    src: "images/dashboard.png",
    caption: "Dashboard (Dark Theme) — Live Kokoro TTS, Ollama LLM, and Workspace overview.",
  },
  dashboard_light: {
    src: "images/dashboard_light.png",
    caption: "Dashboard (Light Theme) — Clean, eye-friendly studio workspace in light mode.",
  },
  tts: {
    src: "images/tts.png",
    caption: "Text to Speech — Unlimited text, smart paragraph chunking, presets, and waveform player.",
  },
  voices: {
    src: "images/voice_library_light_theme.png",
    caption: "Voice Library — Audition and filter all 54 local Kokoro v1.0 voices.",
  },
  models: {
    src: "images/model_manager.png",
    caption: "Model Manager — Auto-detect Kokoro ONNX, Ollama models, Whisper, and hardware.",
  },
  settings: {
    src: "images/settings.png",
    caption: "Settings — Local output folder, WAV/MP3/FLAC defaults, speed, and theme.",
  },
  about: {
    src: "images/about.png",
    caption: "About — Privacy-first architecture and creator credits.",
  },
};

const tabBtns = document.querySelectorAll(".tab-btn");
const galleryImg = document.getElementById("gallery-img");
const galleryCaption = document.getElementById("gallery-caption");

tabBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const key = btn.dataset.shot;
    const item = GALLERY_DATA[key];
    if (!item || !galleryImg || !galleryCaption) return;
    tabBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    galleryImg.src = item.src;
    galleryCaption.textContent = item.caption;
  });
});
