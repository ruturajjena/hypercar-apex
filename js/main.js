/* ════════════════════════════════════════════════════════
   APEX MOTORS — scroll-driven cinematic engine
   ════════════════════════════════════════════════════════ */
"use strict";

gsap.registerPlugin(ScrollTrigger);

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = window.matchMedia("(pointer: coarse)").matches;

/* ─────────────────────────────────────────────
   Preloader — waits for both films to buffer
───────────────────────────────────────────── */
const vid1 = $("#vid1");
const vid2 = $("#vid2");

/* Fetch a film fully into memory → blob URL. Guarantees the browser can
   seek to any frame instantly (no Range-request dependency, no buffering
   hitches mid-scrub). Reports byte-level progress. */
async function fetchFilm(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const total = +res.headers.get("Content-Length") || 0;
  if (!res.body || !total) {
    const blob = await res.blob();
    onProgress(1);
    return URL.createObjectURL(blob);
  }
  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onProgress(Math.min(received / total, 1));
  }
  return URL.createObjectURL(new Blob(chunks, { type: "video/mp4" }));
}

function preload() {
  return new Promise((resolve) => {
    let shown = 0;
    let done = false;
    const bar = $("#preBar");
    const pct = $("#prePct");
    const real = [0, 0];

    gsap.to("#preWord span", {
      opacity: 1, y: 0, filter: "blur(0px)",
      duration: 1.1, stagger: 0.09, ease: "power3.out", delay: 0.15,
    });
    gsap.to(".preloader__sub", { opacity: 1, duration: 1.2, delay: 0.7 });

    function render() {
      const target = ((real[0] + real[1]) / 2) * 100;
      shown = Math.max(shown, Math.min(target, 100));
      bar.style.transform = `scaleX(${shown / 100})`;
      pct.textContent = String(Math.round(shown)).padStart(2, "0");
    }

    const whenSeekable = (v) => new Promise((ok) => {
      if (v.readyState >= 1) return ok();
      v.addEventListener("loadedmetadata", () => ok(), { once: true });
    });

    (async () => {
      try {
        const [u1, u2] = await Promise.all([
          fetchFilm(vid1.getAttribute("src"), (p) => { real[0] = p; render(); }),
          fetchFilm(vid2.getAttribute("src"), (p) => { real[1] = p; render(); }),
        ]);
        vid1.src = u1;
        vid2.src = u2;
        // the finale replays the closing of the same film — reuse the blob
        // so the 6.8s seek works even on hosts without Range support
        $("#vid3").src = u2;
        await Promise.all([whenSeekable(vid1), whenSeekable(vid2)]);
      } catch {
        // fall back to the original src attributes — the show goes on
      }
      finish();
    })();

    const failsafe = setTimeout(finish, 12000);

    function finish() {
      if (done) return;
      done = true;
      clearTimeout(failsafe);
      real[0] = real[1] = 1;
      render();
      gsap.timeline({ delay: 0.45, onComplete: resolve })
        .to(".preloader__meter, .preloader__pct", { opacity: 0, duration: 0.4 }, 0)
        .to(".preloader__mark", { y: -30, opacity: 0, filter: "blur(8px)", duration: 0.9, ease: "power3.in" }, 0.05)
        .to("#preloader", { opacity: 0, duration: 0.9, ease: "power2.inOut" }, 0.5)
        .set("#preloader", { display: "none" });
    }
  });
}

/* ─────────────────────────────────────────────
   Smooth scroll (Lenis) + ScrollTrigger sync
───────────────────────────────────────────── */
let lenis = null;
function initSmoothScroll() {
  if (reduceMotion) return;
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.95 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
function scrollToEl(el) {
  if (lenis) lenis.scrollTo(el, { duration: 1.8, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else el.scrollIntoView({ behavior: "smooth" });
}

/* ─────────────────────────────────────────────
   Video scrubbing — lerped currentTime
───────────────────────────────────────────── */
function makeScrubber(video, getTime) {
  let current = getTime();
  gsap.ticker.add(() => {
    current += (getTime() - current) * (reduceMotion ? 1 : 0.14);
    if (video.readyState >= 2 && Math.abs(video.currentTime - current) > 0.008) {
      video.currentTime = current;
    }
  });
}

/* ─────────────────────────────────────────────
   ACT I — hero, specs, colour reveal (one pin)
   Footage (measured): obsidian 0–1.9s · liquid morph 2.0–2.4s ·
   crimson 2.5–3.3s · morph 3.4–4.2s · titanium 4.3–9.5s
───────────────────────────────────────────── */
function buildAct1() {
  const film = { t: 0 };
  makeScrubber(vid1, () => film.t);

  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: "#act1",
      start: "top top",
      end: "+=780%",
      pin: ".act1__stage",
      scrub: reduceMotion ? true : 0.7,
      anticipatePin: 1,
    },
  });

  // Piecewise scroll → film-time map: linger on the black car for the
  // specs, then ride each real paint-morph exactly as its name arrives.
  tl.to(film, { t: 0.3, duration: 0.1 }, 0)        // title holds, car creeps
    .to(film, { t: 1.8, duration: 0.4 }, 0.1)      // specs over obsidian car
    .to(film, { t: 1.95, duration: 0.12 }, 0.5)    // obsidian named, near-still
    .to(film, { t: 2.5, duration: 0.06 }, 0.62)    // liquid morph → red
    .to(film, { t: 3.3, duration: 0.12 }, 0.68)    // crimson turntable
    .to(film, { t: 4.3, duration: 0.06 }, 0.8)     // liquid morph → silver
    .to(film, { t: 9.5, duration: 0.14 }, 0.86);   // titanium, headlights ignite

  // Phase A — title separates, scales, dissolves (0 → 0.1)
  tl.to("#heroHint", { opacity: 0, duration: 0.02 }, 0.004)
    .to("#heroEyebrow", { opacity: 0, y: -26, duration: 0.04 }, 0.008)
    .to("#heroTag", { opacity: 0, y: -20, letterSpacing: "0.4em", duration: 0.05 }, 0.012)
    .to("#wordApex", { scale: 1.14, y: -46, letterSpacing: "0.22em", opacity: 0, filter: "blur(14px)", duration: 0.085 }, 0.015)
    .to("#wordMotors", { scale: 1.06, y: 56, letterSpacing: "0.7em", opacity: 0, filter: "blur(10px)", duration: 0.085 }, 0.02);

  // Phase B — floating specs over the black car (0.1 → 0.5)
  const specs = $$("[data-spec]");
  const specWindows = [
    [0.105, 0.185], [0.185, 0.265], [0.265, 0.345], [0.345, 0.425], [0.425, 0.5],
  ];
  specs.forEach((el, i) => {
    const [a, b] = specWindows[i];
    const mid = b - a;
    tl.fromTo(el,
      { opacity: 0, y: 44, filter: "blur(10px)" },
      { opacity: 1, y: 0, filter: "blur(0px)", duration: mid * 0.38 }, a)
      .to(el, { opacity: 0, y: -40, filter: "blur(8px)", duration: mid * 0.3 }, b - mid * 0.3);
  });

  // Phase C — colour reveal synced to the paint in the footage
  tl.to(".finishes__eyebrow", { opacity: 1, duration: 0.03 }, 0.505)
    .to(".finishes__dots", { opacity: 1, duration: 0.03 }, 0.505);

  const finishes = [
    { name: "obsidian", from: 0.51, to: 0.63 },
    { name: "crimson", from: 0.675, to: 0.805 },
    { name: "titanium", from: 0.85, to: 0.97 },
  ];
  finishes.forEach(({ name, from, to }, i) => {
    const el = $(`[data-finish="${name}"]`);
    const spans = $$("span", el);
    const span = to - from;
    tl.set(el, { opacity: 1 }, from)
      .fromTo(spans,
        { yPercent: 120, opacity: 0, filter: "blur(6px)" },
        { yPercent: 0, opacity: 1, filter: "blur(0px)", duration: span * 0.3, stagger: span * 0.05 }, from)
      .call(setDot, [name], from + 0.001);
    if (i < finishes.length - 1) {
      tl.to(spans, { yPercent: -120, opacity: 0, filter: "blur(6px)", duration: span * 0.26, stagger: span * 0.04 }, to - span * 0.26)
        .set(el, { opacity: 0 }, to);
      // liquid light sweep across the paint change
      tl.fromTo("#sweep", { left: "-50%" }, { left: "125%", duration: 0.075, ease: "power2.inOut" }, to - 0.02);
    } else {
      tl.to(spans, { yPercent: -120, opacity: 0, duration: span * 0.2, stagger: span * 0.03 }, to)
        .to(".finishes__eyebrow, .finishes__dots", { opacity: 0, duration: 0.02 }, to + 0.01);
    }
  });

  // Colour auras breathing behind each finish
  const auras = {
    obsidian: "radial-gradient(60% 55% at 30% 75%, rgba(200,165,104,0.14), transparent 70%)",
    crimson: "radial-gradient(62% 58% at 32% 72%, rgba(193,39,45,0.22), transparent 70%)",
    titanium: "radial-gradient(62% 58% at 32% 72%, rgba(205,210,216,0.16), transparent 70%)",
  };
  finishes.forEach(({ name, from, to }) => {
    tl.to("#aura", { opacity: 1, background: auras[name], duration: (to - from) * 0.3 }, from)
      .to("#aura", { opacity: 0, duration: 0.02 }, to);
  });

  function setDot(name) {
    $$("[data-dot]").forEach((d) => d.classList.toggle("is-on", d.dataset.dot === name));
  }
}

/* ─────────────────────────────────────────────
   Performance — count-ups & light streaks
───────────────────────────────────────────── */
function buildPerformance() {
  $$(".perf .reveal, .eng .reveal").forEach((el) => {
    gsap.to(el, {
      opacity: 1, y: 0, duration: 1.4, ease: "power3.out",
      scrollTrigger: { trigger: el, start: "top 86%" },
    });
  });

  $$(".stat").forEach((stat) => {
    const numEl = $(".stat__num", stat);
    const target = parseFloat(stat.dataset.count);
    const decimals = parseInt(stat.dataset.decimals, 10);
    const comma = stat.dataset.comma === "1";
    const obj = { v: 0 };
    ScrollTrigger.create({
      trigger: stat,
      start: "top 82%",
      once: true,
      onEnter() {
        gsap.to(obj, {
          v: target, duration: 2.4, ease: "power4.out",
          onUpdate() {
            let out = obj.v.toFixed(decimals);
            if (comma) out = Number(out).toLocaleString("en-US");
            numEl.textContent = out;
          },
        });
        gsap.fromTo($(".stat__rule", stat), { scaleX: 0 }, { scaleX: 1, duration: 1.6, ease: "power3.out", delay: 0.3 });
      },
    });
  });

  // light streaks sweeping through
  $$(".perf__streaks i").forEach((el, i) => {
    gsap.fromTo(el,
      { x: 0, opacity: 0 },
      {
        x: "160vw", opacity: 0.9, duration: 1.6 + i * 0.35, ease: "power2.in",
        repeat: -1, repeatDelay: 3.2 + i * 1.4, delay: i * 0.9,
        scrollTrigger: { trigger: ".perf", start: "top 70%", toggleActions: "play pause resume pause" },
      });
  });
}

/* ─────────────────────────────────────────────
   Engineering — parallax float + hover glow
───────────────────────────────────────────── */
function buildEngineering() {
  $$(".card").forEach((card) => {
    const amt = parseFloat(card.dataset.parallax || 0);
    if (amt && !reduceMotion) {
      gsap.fromTo(card, { y: -amt }, {
        y: amt, ease: "none",
        scrollTrigger: { trigger: card, start: "top bottom", end: "bottom top", scrub: 1.2 },
      });
    }
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
      card.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
    });
  });
}

/* ─────────────────────────────────────────────
   ACT II — iris morph into the details film
   Footage (measured): side car 0–1.2 · carbon hood 1.4–2.2 ·
   headlights 2.5–3.6 · wheel 4.0–5.2 · intake 5.5–6.1 ·
   mirror 6.4–7.7 · rear wing 8.0–9.6
───────────────────────────────────────────── */
function buildAct2() {
  const film = { t: 0.2 };
  makeScrubber(vid2, () => film.t);

  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: "#act2",
      start: "top top",
      end: "+=560%",
      pin: ".act2__stage",
      scrub: reduceMotion ? true : 0.7,
      anticipatePin: 1,
    },
  });

  // scroll → film time (film starts once the iris is opening)
  tl.to(film, { t: 9.6, duration: 0.9, ease: "none" }, 0.1);

  // depth-of-field iris morph in
  tl.fromTo("#act2Mask",
    { clipPath: "circle(8% at 50% 55%)", filter: "blur(18px) brightness(0.7)" },
    { clipPath: "circle(142% at 50% 55%)", filter: "blur(0px) brightness(1)", duration: 0.12, ease: "power2.out" }, 0)
    .fromTo("#act2Eyebrow", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.04 }, 0.05)
    .to("#act2Eyebrow", { opacity: 0, duration: 0.03 }, 0.2);

  const caps = $$("[data-cap]");
  const windows = [
    [0.11, 0.196], [0.22, 0.3], [0.33, 0.425], [0.465, 0.575], [0.695, 0.815], [0.855, 0.975],
  ];
  caps.forEach((el, i) => {
    const [a, b] = windows[i];
    const w = b - a;
    tl.fromTo(el,
      { opacity: 0, y: 50, filter: "blur(10px)" },
      { opacity: 1, y: 0, filter: "blur(0px)", duration: w * 0.32 }, a)
      .to(el, { opacity: 0, y: -44, filter: "blur(8px)", duration: w * 0.26 }, b - w * 0.26);
  });
}

/* ─────────────────────────────────────────────
   Horizontal showcase
───────────────────────────────────────────── */
function buildGallery() {
  const track = $("#galTrack");
  const getDist = () => track.scrollWidth - window.innerWidth;

  const tween = gsap.to(track, {
    x: () => -getDist(),
    ease: "none",
    scrollTrigger: {
      trigger: "#gallery",
      start: "top top",
      end: () => `+=${getDist()}`,
      pin: ".gal__stage",
      scrub: reduceMotion ? true : 0.8,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate(st) {
        $("#galBar").style.transform = `scaleX(${st.progress})`;
      },
    },
  });

  // inner parallax per panel
  $$(".panel__img img").forEach((img) => {
    gsap.fromTo(img, { xPercent: -7 }, {
      xPercent: 0, ease: "none",
      scrollTrigger: { containerAnimation: tween, trigger: img.closest(".panel"), start: "left right", end: "right left", scrub: true },
    });
  });
}

/* ─────────────────────────────────────────────
   Finale — closing hero
───────────────────────────────────────────── */
function buildFinale() {
  const vid3 = $("#vid3");
  const START = 6.8;

  const st = ScrollTrigger.create({
    trigger: "#finale",
    start: "top 65%",
    onEnter: playEnding,
    onEnterBack: playEnding,
  });
  function playEnding() {
    try {
      vid3.currentTime = START;
      vid3.play().catch(() => {});
    } catch { /* metadata not ready yet */ }
  }
  // browsers pause occluded videos — resume the push-in whenever the
  // finale is on screen and the film hasn't reached its hero pose yet
  setInterval(() => {
    if (st.isActive && vid3.paused && !vid3.ended && vid3.readyState >= 2) {
      vid3.play().catch(() => {});
    }
  }, 700);

  // camera push
  gsap.fromTo(vid3, { scale: 1.18 }, {
    scale: 1, ease: "none",
    scrollTrigger: { trigger: "#finale", start: "top bottom", end: "bottom bottom", scrub: 0.6 },
  });

  const lines = $$(".finale__title .line span");
  gsap.to(lines, {
    y: 0, duration: 1.5, ease: "power4.out", stagger: 0.14,
    scrollTrigger: { trigger: "#finale", start: "top 45%" },
  });
  $$(".finale .reveal").forEach((el, i) => {
    gsap.to(el, {
      opacity: 1, y: 0, duration: 1.3, ease: "power3.out", delay: 0.2 + i * 0.15,
      scrollTrigger: { trigger: "#finale", start: "top 45%" },
    });
  });
}

/* ─────────────────────────────────────────────
   Nav behaviour
───────────────────────────────────────────── */
function buildNav() {
  const nav = $("#nav");
  let lastY = 0;
  ScrollTrigger.create({
    start: 0,
    end: "max",
    onUpdate(st) {
      const y = st.scroll();
      nav.classList.toggle("is-solid", y > 60);
      nav.classList.toggle("is-hidden", y > lastY && y > 500);
      lastY = y;
    },
  });
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const target = $(a.getAttribute("href"));
      if (!target) return;
      e.preventDefault();
      scrollToEl(target);
    });
  });
}

/* ─────────────────────────────────────────────
   Custom cursor
───────────────────────────────────────────── */
function buildCursor() {
  if (isTouch || reduceMotion) return;
  const dot = $("#cursorDot");
  const ring = $("#cursorRing");
  const pos = { x: -100, y: -100 };
  const ringPos = { x: -100, y: -100 };
  window.addEventListener("pointermove", (e) => { pos.x = e.clientX; pos.y = e.clientY; });
  gsap.ticker.add(() => {
    ringPos.x += (pos.x - ringPos.x) * 0.16;
    ringPos.y += (pos.y - ringPos.y) * 0.16;
    dot.style.transform = `translate(${pos.x}px, ${pos.y}px) translate(-50%,-50%)`;
    ring.style.transform = `translate(${ringPos.x}px, ${ringPos.y}px) translate(-50%,-50%)`;
  });
  document.addEventListener("pointerover", (e) => {
    ring.classList.toggle("is-hover", !!e.target.closest("[data-hover], a, button"));
  });
}

/* ─────────────────────────────────────────────
   Ambient dust particles
───────────────────────────────────────────── */
function buildDust() {
  if (reduceMotion) return;
  const canvas = $("#dust");
  const ctx = canvas.getContext("2d");
  let w, h, parts;
  const COUNT = isTouch ? 22 : 44;

  function resize() {
    w = canvas.width = window.innerWidth * devicePixelRatio;
    h = canvas.height = window.innerHeight * devicePixelRatio;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
  }
  function spawn() {
    parts = Array.from({ length: COUNT }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: (Math.random() * 1.4 + 0.3) * devicePixelRatio,
      vx: (Math.random() - 0.5) * 0.12 * devicePixelRatio,
      vy: (-Math.random() * 0.18 - 0.03) * devicePixelRatio,
      a: Math.random() * 0.5 + 0.08,
      tw: Math.random() * Math.PI * 2,
    }));
  }
  resize(); spawn();
  window.addEventListener("resize", () => { resize(); spawn(); });

  gsap.ticker.add((t) => {
    ctx.clearRect(0, 0, w, h);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy;
      if (p.y < -10 || p.x < -10 || p.x > w + 10) { p.x = Math.random() * w; p.y = h + 10; }
      const alpha = p.a * (0.6 + 0.4 * Math.sin(t * 1.4 + p.tw));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(232,225,210,${alpha})`;
      ctx.fill();
    }
  });
}

/* ─────────────────────────────────────────────
   Reserve modal
───────────────────────────────────────────── */
function buildModal() {
  const modal = $("#modal");
  const open = () => { modal.classList.add("is-open"); };
  const close = () => { modal.classList.remove("is-open"); };
  $("#reserveBtn").addEventListener("click", open);
  $("#modalClose").addEventListener("click", close);
  $("#modalScrim").addEventListener("click", close);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  $("#reserveForm").addEventListener("submit", (e) => {
    e.preventDefault();
    modal.classList.add("is-done");
  });
}

/* ─────────────────────────────────────────────
   Ignition
───────────────────────────────────────────── */
async function ignite() {
  initSmoothScroll();
  buildNav();
  buildCursor();
  buildModal();

  await preload();

  buildAct1();
  buildPerformance();
  buildEngineering();
  buildAct2();
  buildGallery();
  buildFinale();
  buildDust();

  // entrance — fade in from black, hero type arrives
  gsap.timeline()
    .from("#heroEyebrow", { opacity: 0, y: 20, duration: 1.2, ease: "power3.out" }, 0.1)
    .from("#wordApex", { opacity: 0, y: 60, filter: "blur(16px)", duration: 1.6, ease: "power4.out" }, 0.25)
    .from("#wordMotors", { opacity: 0, y: 40, letterSpacing: "0.6em", duration: 1.6, ease: "power4.out" }, 0.45)
    .from("#heroTag", { opacity: 0, y: 24, duration: 1.3, ease: "power3.out" }, 0.75)
    .from("#heroHint", { opacity: 0, duration: 1.2 }, 1.2)
    .from("#nav", { y: -30, opacity: 0, duration: 1.2, ease: "power3.out" }, 0.9);

  ScrollTrigger.refresh();
}

document.readyState === "loading"
  ? document.addEventListener("DOMContentLoaded", ignite)
  : ignite();
