// 1. Multi-layer 3D Scroll + Mouse Parallax
const parallaxEls = document.querySelectorAll(".parallax-bg");
let mouseNX = 0;
let mouseNY = 0;

function updateParallax() {
  parallaxEls.forEach((el) => {
    const section = el.parentElement;
    if (!section) return;
    const rect = section.getBoundingClientRect();
    const speed = parseFloat(el.dataset.speed || "0.24");
    const yOffset = -rect.top * speed;
    const mx = mouseNX * 16;
    const my = mouseNY * 12;
    el.style.transform = `translate3d(${mx.toFixed(1)}px, ${(yOffset + my).toFixed(1)}px, 0) scale(1.1)`;
  });
}

window.addEventListener("scroll", () => requestAnimationFrame(updateParallax), { passive: true });
window.addEventListener(
  "mousemove",
  (e) => {
    mouseNX = e.clientX / window.innerWidth - 0.5;
    mouseNY = e.clientY / window.innerHeight - 0.5;
    requestAnimationFrame(updateParallax);
  },
  { passive: true }
);
updateParallax();

// 2. 3D Perspective Tilt on Hero Screenshot
const heroStage = document.getElementById("hero-stage");
const heroShot = document.getElementById("hero-shot");

if (heroStage && heroShot) {
  heroStage.addEventListener("mousemove", (e) => {
    const rect = heroStage.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    heroShot.style.transform = `rotateY(${(x * 8).toFixed(2)}deg) rotateX(${(-y * 6).toFixed(2)}deg)`;
  });
  heroStage.addEventListener("mouseleave", () => {
    heroShot.style.transform = "rotateY(0deg) rotateX(0deg)";
  });
}

// 3. 3D Tilt + Spotlight Glow on Feature Cards
document.querySelectorAll(".tilt-card").forEach((card) => {
  card.addEventListener("mousemove", (e) => {
    const rect = card.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    card.style.setProperty("--mx", `${px}px`);
    card.style.setProperty("--my", `${py}px`);
    const rx = -((py / rect.height) - 0.5) * 8;
    const ry = ((px / rect.width) - 0.5) * 8;
    card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px)`;
  });
  card.addEventListener("mouseleave", () => {
    card.style.transform = "";
  });
});

// 4. Scroll Reveal Observer
const revealObs = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        revealObs.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12 }
);
document.querySelectorAll(".reveal").forEach((el) => revealObs.observe(el));

// 5. Interactive Screenshot Gallery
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
    galleryImg.classList.add("switching");
    setTimeout(() => {
      galleryImg.src = item.src;
      galleryCaption.textContent = item.caption;
      galleryImg.classList.remove("switching");
    }, 150);
  });
});

// 6. Interactive Preset Explorer
const PRESET_DATA = {
  youtube: { voice: "af_nova", speed: "1.06x", sentence: "0.20s", clause: "0.08s" },
  documentary: { voice: "am_adam", speed: "0.94x", sentence: "0.35s", clause: "0.14s" },
  audiobook: { voice: "bm_fable", speed: "0.96x", sentence: "0.30s", clause: "0.12s" },
  educational: { voice: "af_sarah", speed: "0.98x", sentence: "0.28s", clause: "0.12s" },
  podcast: { voice: "af_bella", speed: "1.02x", sentence: "0.22s", clause: "0.09s" },
  corporate: { voice: "am_michael", speed: "1.00x", sentence: "0.25s", clause: "0.10s" },
  storytelling: { voice: "bm_george", speed: "0.93x", sentence: "0.34s", clause: "0.14s" },
  casual: { voice: "am_eric", speed: "1.03x", sentence: "0.20s", clause: "0.08s" },
};

document.querySelectorAll(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const p = PRESET_DATA[btn.dataset.preset];
    if (!p) return;
    document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("p-voice").textContent = p.voice;
    document.getElementById("p-speed").textContent = p.speed;
    document.getElementById("p-sent").textContent = p.sentence;
    document.getElementById("p-clause").textContent = p.clause;
  });
});
