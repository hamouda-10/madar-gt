const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];

const heroCars = MADAR_CARS.slice(0, 3);
const cars = heroCars.map((c) => [
  c.make,
  c.title,
  c.arMake,
  String(c.hp),
  String(c.accel),
  c.topSpeedDisplay,
  c.engineShort,
  c.bg,
  c.ink,
]);

let en = false;
try {
  en = localStorage.getItem("madar_lang") === "en";
} catch {
  // Ignore storage errors
}

let active = -1,
  selected = 0,
  sound = false,
  ctx,
  osc,
  osc2,
  filterNode,
  volume,
  rpmAnimFrame;

const tr = (a, b) => (en ? b : a),
  model = (i) => heroCars[i].model,
  nameOf = (i) =>
    (en ? heroCars[i].make : heroCars[i].arMake) +
    " \u2066" +
    heroCars[i].model +
    "\u2069",
  reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

heroCars.forEach((car, i) => {
  const { make, title, bg, ink, gradTop, gradBot } = car;
  $("#slides").insertAdjacentHTML(
    "beforeend",
    `<div class="slide ${i === 2 ? "night" : ""}" style="--bg:${bg}"><div class="wall"></div><div class="floor"></div><div class="type"><div class="make">${make}</div><svg viewBox="0 0 1000 180" preserveAspectRatio="none"><defs><linearGradient id="g${i}" x2="0%" y2="100%"><stop stop-color="${gradTop}"/><stop offset=".55" stop-color="${ink}"/><stop offset="1" stop-color="${gradBot}"/></linearGradient></defs><text x="500" text-anchor="middle" y="164" font-family="Arial,sans-serif" font-weight="1000" font-size="213" textLength="979" lengthAdjust="spacingAndGlyphs" fill="url(#g${i})" stroke="url(#g${i})" stroke-width="7" stroke-linejoin="round">${title}</text></svg></div><div class="auto"><img alt="${make} ${title}" src="assets/${i}.webp"><img alt="" src="assets/${i}.webp"></div></div>`,
  );
  $(".choice").innerHTML +=
    '<button aria-label="' + make + '" onclick="go(' + i + ')"></button>';
});

function stats(i) {
  return [
    tr("حصان", "PS"),
    tr("ثانية (0–100)", "0–100 km/h (s)"),
    tr("كم/ساعة", "km/h"),
  ]
    .map(
      (s, j) =>
        "<div><b>" +
        cars[i][j + 3] +
        '</b><span dir="auto">' +
        s +
        "</span></div>",
    )
    .join("");
}

function hall() {
  jump("garage");
}

function jump(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
}

function inspect() {
  const idx = Math.max(0, Math.min(heroCars.length - 1, active));
  selected = idx;
  if (typeof window.openInspector === "function") {
    window.openInspector(heroCars[idx].id);
  } else {
    jump("garage");
  }
}

function go(i) {
  scrollTo({
    top: ((i + 3) % 3) * $(".stage").offsetHeight,
    behavior: reduced ? "instant" : "smooth",
  });
}

$("#prev").onclick = () => go(active - 1);
$("#next").onclick = () => go(active + 1);

let tx, ty;
$(".stage").ontouchstart = (e) => {
  tx = e.touches[0].clientX;
  ty = e.touches[0].clientY;
};
$(".stage").ontouchend = (e) => {
  let dx = e.changedTouches[0].clientX - tx;
  if (
    Math.abs(dx) > 48 &&
    Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - ty) * 1.5
  )
    go(active - Math.sign(dx));
};

onkeydown = (e) => {
  const inspOpen =
    document.getElementById("inspector-backdrop") &&
    !document.getElementById("inspector-backdrop").hidden;
  if (inspOpen) return;
  if (
    scrollY < $("#tunnel").offsetTop &&
    ["ArrowLeft", "ArrowRight"].includes(e.key)
  ) {
    go(active + (e.key === "ArrowLeft" ? -1 : 1));
  }
};

const slides = all(".slide"),
  clamp = (x) => Math.max(0, Math.min(1, x));

function ensureAudio() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    ctx = new AudioCtx();
    osc = ctx.createOscillator();
    osc2 = ctx.createOscillator();
    filterNode = ctx.createBiquadFilter();
    filterNode.type = "lowpass";
    filterNode.Q.value = 3.2;
    filterNode.frequency.value = 380;
    volume = ctx.createGain();
    volume.gain.value = 0;

    const subGain = ctx.createGain();
    subGain.gain.value = 0.45;
    osc.connect(filterNode);
    osc2.connect(subGain).connect(filterNode);
    filterNode.connect(volume).connect(ctx.destination);
    osc.start();
    osc2.start();
  }
  return true;
}

function playEngineRev(carObj, onRpm) {
  if (!ensureAudio()) return;
  const profile = (carObj && carObj.sound) || {
    baseHz: 39,
    peakHz: 140,
    harmonic: 2,
    type: "sawtooth",
    filterHz: 420,
  };
  const redline = (carObj && carObj.redline) || 8500;
  if (ctx.state === "suspended") ctx.resume();

  const now = ctx.currentTime;
  osc.type = profile.type;
  osc2.type = profile.type === "triangle" ? "sine" : "triangle";
  filterNode.frequency.cancelScheduledValues(now);
  filterNode.frequency.setValueAtTime(profile.filterHz * 0.55, now);
  filterNode.frequency.exponentialRampToValueAtTime(
    profile.filterHz * 1.9,
    now + 0.55,
  );
  filterNode.frequency.exponentialRampToValueAtTime(
    profile.filterHz * 0.6,
    now + 1.45,
  );

  osc.frequency.cancelScheduledValues(now);
  osc.frequency.setValueAtTime(profile.baseHz, now);
  osc.frequency.exponentialRampToValueAtTime(profile.peakHz, now + 0.55);
  osc.frequency.exponentialRampToValueAtTime(profile.baseHz * 0.96, now + 1.45);

  osc2.frequency.cancelScheduledValues(now);
  osc2.frequency.setValueAtTime(profile.baseHz * profile.harmonic, now);
  osc2.frequency.exponentialRampToValueAtTime(
    profile.peakHz * profile.harmonic,
    now + 0.55,
  );
  osc2.frequency.exponentialRampToValueAtTime(
    profile.baseHz * profile.harmonic * 0.96,
    now + 1.45,
  );

  volume.gain.cancelScheduledValues(now);
  volume.gain.setTargetAtTime(0.14, now, 0.06);
  volume.gain.setTargetAtTime(0.014, now + 0.6, 0.3);
  if (!sound) {
    volume.gain.setTargetAtTime(0.0001, now + 1.5, 0.14);
  }

  if (typeof onRpm === "function") {
    cancelAnimationFrame(rpmAnimFrame);
    const t0 = performance.now();
    const tick = (t) => {
      const elapsed = (t - t0) / 1450;
      if (elapsed >= 1) {
        onRpm(Math.round(redline * 0.11), 0.11);
        return;
      }
      const norm =
        elapsed < 0.38
          ? 0.11 + 0.87 * Math.sin((elapsed / 0.38) * (Math.PI / 2))
          : 0.98 - 0.87 * ((elapsed - 0.38) / 0.62) ** 0.7;
      onRpm(Math.round(redline * norm), norm);
      rpmAnimFrame = requestAnimationFrame(tick);
    };
    rpmAnimFrame = requestAnimationFrame(tick);
  }
}

function rev() {
  if (!sound) return;
  const idx = Math.max(0, Math.min(heroCars.length - 1, active));
  playEngineRev(heroCars[idx]);
}

$(".audio").onclick = () => {
  if (!ensureAudio()) return;
  sound = !sound;
  if (sound) {
    ctx.resume();
    rev();
  } else {
    ctx.suspend();
  }
  $(".audio").classList.toggle("playing", sound);
  $(".audio").setAttribute("aria-pressed", sound);
};

function labels() {
  document.documentElement.lang = en ? "en" : "ar";
  document.documentElement.dir = en ? "ltr" : "rtl";
  document.title = tr(
    "مدار — معرض السيارات الرياضية والفائقة الفخامة",
    "Madar GT — Luxury & Hypercar Virtual Showroom",
  );
  $("#lang").textContent = tr("EN", "عربي");
  $(".audio span").textContent = tr("الصوت", "Sound");
  all("nav button").forEach(
    (b, i) =>
      (b.textContent = tr(
        ["السيارات", "النفق", "صالة العرض", "المقارنة"],
        ["Cars", "Tunnel", "Showroom", "Compare"],
      )[i]),
  );
  $("#prev").ariaLabel = tr("السابقة", "Previous");
  $("#next").ariaLabel = tr("التالية", "Next");
  $(".hero-actions button:first-child").textContent = tr(
    "عرض التفاصيل الكاملة",
    "Full dossier",
  );
  $(".hero-actions .hero-secondary").textContent = tr(
    "تصفّح 15 سيارة",
    "Browse 15 cars",
  );
  $(".switch span").textContent = tr("مرّر للاستكشاف", "Scroll to explore");
  $(".caption h2").textContent = tr(
    "بوغاتي شيرون بور سبورت",
    "Bugatti Chiron Pur Sport",
  );
  $(".caption p").textContent = tr(
    "من الثبات إلى 100 كم/ساعة في 2.3 ثانية · محرك W16 رباعي التيربو بقوة 1,500 حصان.",
    "From 0 to 100 km/h in 2.3 seconds · Quad-turbo W16 producing 1,500 PS.",
  );
  $("#tunnel-enter-btn").textContent = tr(
    "ادخل صالة العرض",
    "Enter showroom",
  );
  $("#tunnel-dossier-btn").textContent = tr(
    "مواصفات بوغاتي",
    "Bugatti dossier",
  );
  $("#tunnel-speed-unit").textContent = tr("كم/ساعة", "KM/H");
  $("#tunnel-gear-label").textContent = tr("الترس", "GEAR");
  active = -1;
  if (typeof render === "function") render();
  if (typeof window.refreshShowroomLabels === "function") {
    window.refreshShowroomLabels();
  }
}

$("#lang").onclick = () => {
  en = !en;
  try {
    localStorage.setItem("madar_lang", en ? "en" : "ar");
  } catch {
    // Ignore storage errors
  }
  labels();
};
