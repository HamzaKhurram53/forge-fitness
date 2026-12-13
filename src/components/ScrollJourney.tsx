"use client";

/**
 * Cinematic scroll-driven 3D homepage journey for FORGE FITNESS.
 *
 * The visitor's scroll position flies the camera through a bright,
 * premium 3D gym interior (entrance aisle → strength racks → rotating
 * Performance Zone → plans viewpoint → finale wide shot) while bold
 * typography scenes and glass membership cards crossfade in sync.
 *
 * Three.js is lazy-loaded from a pinned CDN (dynamic import, code-split)
 * so it never blocks first paint or the join form, and the homepage stays
 * static. The server-rendered poster + hero scene underneath are the
 * fallback if WebGL/CDN is unavailable or the visitor prefers reduced
 * motion — the page is fully usable with 3D disabled. Scroll is never
 * trapped: the canvas ignores pointer events entirely.
 */

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { GYM, pkr, whatsappLink, type Plan } from "@/lib/config";

const THREE_CDNS = [
  "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
  "https://unpkg.com/three@0.170.0/build/three.module.js",
];

/** Scroll-progress centre of each typography scene (0 = top, 1 = end). */
const SCENE_AT = [0.02, 0.2, 0.39, 0.57, 0.77, 0.96];
const SCENE_LABELS = [
  "Welcome",
  "Your gym deserves more",
  "Performance",
  "Performance Zone",
  "Membership plans",
  "Train beyond limits",
];
const PLANS_SCENE = 4;

interface Props {
  memberships: Plan[];
  admission?: Plan;
  pt?: Plan;
}

export default function ScrollJourney({ memberships, admission, pt }: Props) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const cueRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "static">("loading");
  const [menuOpen, setMenuOpen] = useState(false);

  const scrollToScene = (i: number) => {
    const section = sectionRef.current;
    if (!section) return;
    const total = section.offsetHeight - window.innerHeight;
    const top = section.offsetTop + SCENE_AT[i] * Math.max(total, 0);
    window.scrollTo({ top, behavior: "smooth" });
  };

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    let disposed = false;
    let cleanup: (() => void) | null = null;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      section.classList.add("journey-static");
      setStatus("static");
      // Still give the fixed header its solid background past the hero,
      // so it stays readable over the sections below.
      const onScroll = () => {
        navRef.current?.classList.toggle(
          "solid",
          section.getBoundingClientRect().bottom < window.innerHeight * 0.55
        );
      };
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => window.removeEventListener("scroll", onScroll);
    }

    const scenes = Array.from(section.querySelectorAll<HTMLElement>("[data-scene]"));
    const dots = Array.from(section.querySelectorAll<HTMLElement>("[data-dot]"));
    let activeDot = -1;

    const applyProgress = (p: number) => {
      scenes.forEach((el, i) => {
        const d = Math.abs(p - SCENE_AT[i]);
        // Plateau of full opacity around the scene centre, then fade.
        const t = Math.min(1, Math.max(0, (d - 0.045) / 0.05));
        const opacity = 1 - t * t * (3 - 2 * t);
        el.style.opacity = opacity.toFixed(3);
        el.style.visibility = opacity <= 0.01 ? "hidden" : "visible";
        el.style.pointerEvents = opacity > 0.6 ? "auto" : "none";
        const shift = Math.max(-64, Math.min(64, (SCENE_AT[i] - p) * 420));
        el.style.transform = `translateY(${shift.toFixed(1)}px)`;
      });
      let nearest = 0;
      SCENE_AT.forEach((at, i) => {
        if (Math.abs(p - at) < Math.abs(p - SCENE_AT[nearest])) nearest = i;
      });
      if (nearest !== activeDot) {
        activeDot = nearest;
        dots.forEach((d, i) => d.classList.toggle("active", i === nearest));
      }
      if (cueRef.current) {
        cueRef.current.style.opacity = p > 0.04 ? "0" : "1";
      }
    };

    // Scroll → target progress; the render loop damps towards it so the
    // camera glides like a film instead of tracking the wheel 1:1.
    let target = 0;
    let current = 0;
    let sectionVisible = true;
    const readScroll = () => {
      const total = section.offsetHeight - window.innerHeight;
      const rect = section.getBoundingClientRect();
      target = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 0;
      // Nav gains a solid glass background once the journey is past.
      navRef.current?.classList.toggle("solid", rect.bottom < window.innerHeight * 0.55);
    };
    readScroll();
    current = target;
    applyProgress(current);
    window.addEventListener("scroll", readScroll, { passive: true });
    window.addEventListener("resize", readScroll);

    const io = new IntersectionObserver(
      (entries) => { sectionVisible = entries[0]?.isIntersecting ?? true; },
      { threshold: 0.02 }
    );
    io.observe(section);

    let frameApi: { frame: (progress: number, dt: number) => void; dispose: () => void } | null = null;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!sectionVisible || document.hidden) return;
      const k = 1 - Math.exp(-dt * 3.6);
      current += (target - current) * k;
      if (Math.abs(target - current) < 0.00005) current = target;
      applyProgress(current);
      frameApi?.frame(current, dt);
    };
    raf = requestAnimationFrame(loop);

    (async () => {
      try {
        const probe = document.createElement("canvas");
        if (!probe.getContext("webgl2") && !probe.getContext("webgl")) {
          throw new Error("WebGL unavailable");
        }
        let THREE: any = null;
        for (const url of THREE_CDNS) {
          try {
            THREE = await import(/* webpackIgnore: true */ url);
            break;
          } catch {
            /* try the next CDN */
          }
        }
        if (!THREE) throw new Error("Three.js failed to load");
        if (disposed || !mountRef.current) return;
        frameApi = initScene(THREE, mountRef.current);
        if (!disposed) setStatus("ready");
      } catch {
        if (!disposed) setStatus("static");
      }
    })();

    cleanup = () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("scroll", readScroll);
      window.removeEventListener("resize", readScroll);
      frameApi?.dispose();
    };
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="top"
      className="journey"
      aria-label="FORGE FITNESS — scroll through the gym"
    >
      {/* Header lives OUTSIDE .journey-sticky: a fixed element nested in a
          sticky/overflow-hidden ancestor scrolls away with that ancestor
          on mobile browsers once the journey ends. As a direct child of
          the section it stays pinned to the viewport for the whole page. */}
      <header ref={navRef} className="journey-nav">
        <a className="journey-brand" href="#top" aria-label="FORGE FITNESS home">
          <Image src="/logo.jpg" alt="" width={44} height={44} priority />
          <span>
            <strong>FORGE FITNESS</strong>
            <small>{GYM.tagline}</small>
          </span>
        </a>
        <nav
          id="journey-menu"
          className={`journey-menu${menuOpen ? " open" : ""}`}
          aria-label="Main"
        >
          <a href="#plans" onClick={() => setMenuOpen(false)}>Plans</a>
          <a href="#exercises" onClick={() => setMenuOpen(false)}>Exercises</a>
          <a href="#leaderboard" onClick={() => setMenuOpen(false)}>Leaderboard</a>
          <a href="#join" onClick={() => setMenuOpen(false)}>Join</a>
          <a href="#visit" onClick={() => setMenuOpen(false)}>Visit</a>
          <a
            href={whatsappLink("Assalamualaikum FORGE FITNESS, I want to know about membership.")}
            target="_blank"
            rel="noreferrer"
            onClick={() => setMenuOpen(false)}
          >
            WhatsApp
          </a>
        </nav>
        <div className="journey-navcta">
          <Link className="journey-login" href="/portal/login">Member portal</Link>
          <a className="jbtn jbtn-small" href="#join">Join now</a>
        </div>
        {/* Mobile only (CSS hides it on desktop): opens the menu above
            as a dropdown panel. Member portal + Join now stay visible
            in the nav bar itself, so they never hide behind this. */}
        <button
          type="button"
          className={`journey-burger${menuOpen ? " open" : ""}`}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="journey-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span aria-hidden="true" />
          <span aria-hidden="true" />
          <span aria-hidden="true" />
        </button>
      </header>

      <div className="journey-sticky">
        <div className="journey-poster" aria-hidden="true" />
        <div
          ref={mountRef}
          className={`journey-canvas${status === "ready" ? " on" : ""}`}
          aria-hidden="true"
        />
        <div className="journey-vignette" aria-hidden="true" />


        <div className="journey-scenes">
          {/* Scene 1 — hero */}
          <div className="jscene jscene-left" data-scene="0">
            <p className="jeyebrow">Forge Fitness · DHA Phase 3, Lahore</p>
            <h1 className="jheadline">Forged,<br />not born.</h1>
            <p className="jsub">
              Strength &amp; conditioning in the heart of DHA Phase 3. Scroll to
              walk the floor — open every day, {GYM.timings}.
            </p>
            <div className="jcta-row">
              <a className="jbtn" href="#join">Join now</a>
              <a className="jbtn ghost" href="#plans">See plans</a>
            </div>
          </div>

          {/* Scene 2 — aisle */}
          <div className="jscene jscene-left" data-scene="1">
            <p className="jeyebrow">The floor</p>
            <h2 className="jheadline">Your gym<br />deserves more</h2>
            <p className="jsub">
              Heavy iron, honest coaching, and a floor that expects you to show up.
            </p>
          </div>

          {/* Scene 3 — strength racks */}
          <div className="jscene jscene-right" data-scene="2">
            <p className="jeyebrow">Strength floor</p>
            <h2 className="jheadline">Performance</h2>
            <p className="jsub">
              Racks, barbells and plates for real progressive training — not a hotel gym.
            </p>
          </div>

          {/* Scene 4 — performance zone */}
          <div className="jscene jscene-center" data-scene="3">
            <p className="jeyebrow">At the heart of the floor</p>
            <h2 className="jheadline">Performance<br />Zone</h2>
            <p className="jsub">
              The rotating platform. Deadlifts, kettlebells, conditioning — one stage.
            </p>
            <div className="jcta-row center">
              <button
                type="button"
                className="jbtn"
                onClick={() => scrollToScene(PLANS_SCENE)}
              >
                Explore membership
              </button>
            </div>
          </div>

          {/* Scene 5 — membership cards */}
          <div className="jscene jscene-center jscene-plans" data-scene="4">
            <p className="jeyebrow">Membership</p>
            <h2 className="jheadline jheadline-medium">Train on your terms</h2>
            <div className="jcards">
              {memberships.map((p) => {
                const featured = p.slug === "quarterly";
                return (
                  <article key={p.slug} className={`jcard${featured ? " featured" : ""}`}>
                    {featured && <span className="jcard-badge">Most popular</span>}
                    <h3>{p.name}</h3>
                    <p className="jcard-price">
                      {pkr(p.price_pkr)}
                      <small>{p.duration_months === 1 ? " / month" : ` / ${p.duration_months} months`}</small>
                    </p>
                    <p className="jcard-note">
                      {p.duration_months && p.duration_months > 1
                        ? `${pkr(p.price_pkr / p.duration_months)} a month · full access`
                        : `Full gym access · ${GYM.timings}`}
                    </p>
                    <a className={`jbtn jbtn-small${featured ? " on-accent" : ""}`} href="#join">
                      Choose {p.name}
                    </a>
                  </article>
                );
              })}
            </div>
            <p className="jplans-note">
              One-time admission {admission ? pkr(admission.price_pkr) : "PKR 3,000"}
              {pt ? ` · Personal training ${pkr(pt.price_pkr)}` : ""} · No hidden charges
            </p>
          </div>

          {/* Scene 6 — finale */}
          <div className="jscene jscene-center" data-scene="5">
            <p className="jeyebrow">Forge Fitness · {GYM.timings}</p>
            <h2 className="jheadline">Train beyond<br />limits</h2>
            <p className="jsub">
              {GYM.address} · {GYM.phoneDisplay}
            </p>
            <div className="jcta-row center">
              <a className="jbtn" href="#join">Start today</a>
              <a
                className="jbtn ghost"
                href={whatsappLink("Assalamualaikum FORGE FITNESS, I want to join.")}
                target="_blank"
                rel="noreferrer"
              >
                WhatsApp us
              </a>
            </div>
          </div>
        </div>

        <div className="journey-meta" aria-hidden="true">
          DHA Phase 3, Lahore · Open daily {GYM.timings}
        </div>
        <div ref={cueRef} className="journey-cue" aria-hidden="true">
          <span>Scroll</span>
          <i />
        </div>
        <div className="journey-dots" role="group" aria-label="Journey scenes">
          {SCENE_LABELS.map((label, i) => (
            <button
              key={label}
              type="button"
              data-dot={i}
              className={i === 0 ? "active" : undefined}
              aria-label={`Go to scene: ${label}`}
              onClick={() => scrollToScene(i)}
            />
          ))}
        </div>
        {status === "loading" && (
          <div className="journey-loading" aria-hidden="true">Entering the gym…</div>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 3D scene — bright premium gym interior, scroll-driven camera        */
/* ------------------------------------------------------------------ */

/** Camera shots: scroll-progress time, position, look-at target. */
const SHOTS: { at: number; pos: [number, number, number]; target: [number, number, number] }[] = [
  { at: 0.0, pos: [0, 2.7, 17.5], target: [0, 1.7, -6] },      // entrance, looking in
  { at: 0.2, pos: [0.8, 2.1, 8.5], target: [-4, 1.5, -6] },   // down the central aisle
  { at: 0.39, pos: [-6.8, 2.3, 3.2], target: [-15.5, 1.4, -2.5] }, // strength racks
  { at: 0.57, pos: [-5.6, 2.9, -6.8], target: [0, 1.1, 0] },  // performance zone
  { at: 0.77, pos: [8.2, 3.6, -5.4], target: [0, 1.2, 0.5] }, // plans viewpoint
  { at: 0.88, pos: [6.8, 3.2, 7.8], target: [0, 1.5, 0] },    // swing toward reception
  { at: 1.0, pos: [0, 4.8, 18.5], target: [0, 1.8, -6] },     // finale wide shot
];

function initScene(THREE: any, mount: HTMLDivElement) {
  const weak =
    window.matchMedia("(max-width: 820px)").matches || (navigator.hardwareConcurrency || 8) <= 4;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, weak ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xece3d3);
  scene.fog = new THREE.Fog(0xece3d3, 44, 100);

  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 180);

  /* ---------- procedural environment for PBR reflections ---------- */
  {
    // Tiny fake room (warm ceiling strips, bright window wall, dark floor)
    // baked once into a PMREM so metals/floor/mirrors reflect something
    // plausible instead of flat black.
    const envScene = new THREE.Scene();
    const room = new THREE.Mesh(
      new THREE.BoxGeometry(30, 14, 30),
      new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: 0xcfc4ae })
    );
    room.position.y = 5;
    envScene.add(room);
    const strip = new THREE.MeshBasicMaterial({ color: 0xfff3dd });
    for (let i = -1; i <= 1; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 1.2), strip);
      s.position.set(0, 11.6, i * 7);
      envScene.add(s);
    }
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 8),
      new THREE.MeshBasicMaterial({ color: 0xdcecf2 })
    );
    win.position.set(14.8, 6, 0);
    win.rotation.y = -Math.PI / 2;
    envScene.add(win);
    const warm = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 4),
      new THREE.MeshBasicMaterial({ color: 0xff9a3c })
    );
    warm.position.set(-14.8, 3, 0);
    warm.rotation.y = Math.PI / 2;
    envScene.add(warm);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    scene.environmentIntensity = weak ? 0.45 : 0.55;
    pmrem.dispose();
  }

  /* ---------- procedural textures ---------- */
  function makeTex(
    w: number, h: number,
    draw: (g: CanvasRenderingContext2D) => void,
    opts: { srgb?: boolean; rx?: number; ry?: number } = {}
  ) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d")!);
    const tex = new THREE.CanvasTexture(c);
    if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = weak ? 4 : 8;
    if (opts.rx || opts.ry) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(opts.rx || 1, opts.ry || 1);
    }
    return tex;
  }
  const speckle = (g: CanvasRenderingContext2D, n: number, w: number, h: number, cols: string[], s = 2.4) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = cols[(Math.random() * cols.length) | 0];
      g.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
  };

  // Polished light concrete: colour + roughness (polished lanes = smoother)
  const floorTex = makeTex(512, 512, (g) => {
    g.fillStyle = "#d8d0bf";
    g.fillRect(0, 0, 512, 512);
    speckle(g, 6500, 512, 512, ["#cbc2ae", "#e3dccb", "#c0b6a0", "#d2c9b6", "#b7ab92"]);
    for (let i = 0; i < 30; i++) { // soft tonal clouds / scuffs
      g.fillStyle = `rgba(122,110,88,${0.04 + Math.random() * 0.07})`;
      g.beginPath();
      g.ellipse(Math.random() * 512, Math.random() * 512, 34 + Math.random() * 80, 14 + Math.random() * 32, Math.random() * 3, 0, 7);
      g.fill();
    }
    for (let i = 0; i < 42; i++) { // faint shoe scuff arcs
      g.strokeStyle = `rgba(90,80,64,${0.05 + Math.random() * 0.09})`;
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(Math.random() * 512, Math.random() * 512, 12 + Math.random() * 40, Math.random() * 6, Math.random() * 2 + 0.4);
      g.stroke();
    }
    g.strokeStyle = "rgba(102,93,76,.6)";
    g.lineWidth = 3;
    g.strokeRect(0, 0, 512, 512);
    g.beginPath();
    g.moveTo(256, 0); g.lineTo(256, 512);
    g.moveTo(0, 256); g.lineTo(512, 256);
    g.stroke();
  }, { rx: 9, ry: 6 });
  const floorRough = makeTex(512, 512, (g) => {
    g.fillStyle = "#7d7d7d";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 46; i++) { // polished (darker = smoother) patches
      const gr = g.createRadialGradient(Math.random() * 512, Math.random() * 512, 4, Math.random() * 512, Math.random() * 512, 60 + Math.random() * 110);
      gr.addColorStop(0, "rgba(52,52,52,.55)");
      gr.addColorStop(1, "rgba(52,52,52,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 512, 512);
    }
    speckle(g, 2600, 512, 512, ["#8c8c8c", "#6e6e6e", "#989898"], 2);
    g.strokeStyle = "#b4b4b4";
    g.lineWidth = 3;
    g.strokeRect(0, 0, 512, 512);
    g.beginPath();
    g.moveTo(256, 0); g.lineTo(256, 512);
    g.moveTo(0, 256); g.lineTo(512, 256);
    g.stroke();
  }, { srgb: false, rx: 9, ry: 6 });

  // Warm wood planks with grain + knots; matching roughness
  const woodDraw = (g: CanvasRenderingContext2D) => {
    const tones = ["#bb8c60", "#c4966c", "#af8156", "#bc8e62"];
    for (let p = 0; p < 8; p++) {
      g.fillStyle = tones[p % tones.length];
      g.fillRect(0, p * 64, 512, 64);
      for (let i = 0; i < 60; i++) {
        g.strokeStyle = `rgba(92,58,30,${0.05 + Math.random() * 0.13})`;
        g.lineWidth = 1.3;
        const y = p * 64 + Math.random() * 64;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(150, y + 3, 340, y - 3, 512, y + 2);
        g.stroke();
      }
      if (Math.random() < 0.75) { // knot
        const kx = Math.random() * 512, ky = p * 64 + 14 + Math.random() * 36;
        for (let r = 7; r > 1; r -= 2) {
          g.strokeStyle = `rgba(80,48,24,${0.16 + (7 - r) * 0.05})`;
          g.beginPath();
          g.ellipse(kx, ky, r * 1.7, r, 0, 0, 7);
          g.stroke();
        }
      }
      g.fillStyle = "rgba(68,42,20,.7)";
      g.fillRect(0, p * 64, 512, 3);
      g.fillRect(Math.random() * 512, p * 64, 3, 64);
    }
  };
  const woodTex = makeTex(512, 512, woodDraw, { rx: 1, ry: 1 });
  const woodRough = makeTex(256, 256, (g) => {
    g.fillStyle = "#9a9a9a";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 130; i++) {
      g.strokeStyle = `rgba(70,70,70,${0.12 + Math.random() * 0.2})`;
      const y = Math.random() * 256;
      g.beginPath(); g.moveTo(0, y); g.lineTo(256, y + (Math.random() - 0.5) * 6); g.stroke();
    }
  }, { srgb: false, rx: 1, ry: 1 });
  const woodDeckTex = woodTex.clone();
  woodDeckTex.repeat.set(3, 3);
  woodDeckTex.needsUpdate = true;

  // Vertical wood slats with shadow gaps (back-wall flanks)
  const slatTex = makeTex(512, 512, (g) => {
    g.fillStyle = "#4c3a28";
    g.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 32) {
      const tone = ["#b98a5e", "#c19368", "#ad7f54"][(x / 32) % 3];
      g.fillStyle = tone;
      g.fillRect(x + 3, 0, 26, 512);
      for (let i = 0; i < 26; i++) {
        g.strokeStyle = `rgba(92,58,30,${0.06 + Math.random() * 0.12})`;
        const gx = x + 5 + Math.random() * 22;
        g.beginPath(); g.moveTo(gx, 0); g.lineTo(gx + (Math.random() - 0.5) * 4, 512); g.stroke();
      }
      const hi = g.createLinearGradient(x, 0, x + 32, 0);
      hi.addColorStop(0, "rgba(0,0,0,.38)");
      hi.addColorStop(0.25, "rgba(255,240,220,.10)");
      hi.addColorStop(0.8, "rgba(0,0,0,.05)");
      hi.addColorStop(1, "rgba(0,0,0,.45)");
      g.fillStyle = hi;
      g.fillRect(x, 0, 32, 512);
    }
  }, { rx: 3, ry: 1.4 });

  const plasterTex = makeTex(256, 256, (g) => {
    g.fillStyle = "#efe9dc";
    g.fillRect(0, 0, 256, 256);
    speckle(g, 2600, 256, 256, ["#e7dfcf", "#f5f0e4", "#ded3bf"], 1.8);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = `rgba(160,146,120,${0.03 + Math.random() * 0.05})`;
      g.beginPath();
      g.ellipse(Math.random() * 256, Math.random() * 256, 26 + Math.random() * 60, 16 + Math.random() * 34, Math.random() * 3, 0, 7);
      g.fill();
    }
  }, { rx: 6, ry: 2 });
  const concreteTex = makeTex(256, 256, (g) => {
    g.fillStyle = "#c9c0ae";
    g.fillRect(0, 0, 256, 256);
    speckle(g, 3400, 256, 256, ["#bab09a", "#d5cdbb", "#a99c84"], 2);
    g.strokeStyle = "rgba(110,100,82,.35)";
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
    for (const hx of [42, 214]) for (const hy of [42, 214]) {
      g.fillStyle = "rgba(96,86,68,.5)";
      g.beginPath(); g.arc(hx, hy, 5, 0, 7); g.fill();
    }
  }, { rx: 1, ry: 3 });
  const ceilingTex = makeTex(256, 256, (g) => {
    g.fillStyle = "#f4efe2";
    g.fillRect(0, 0, 256, 256);
    speckle(g, 1500, 256, 256, ["#eae3d2", "#faf6ec"], 1.6);
    g.strokeStyle = "rgba(150,140,120,.5)";
    g.lineWidth = 3;
    g.strokeRect(0, 0, 256, 256);
  }, { rx: 12, ry: 8 });

  // Fine noise for powder-coated steel / vinyl / rubber (roughness + bump)
  const powderTex = makeTex(256, 256, (g) => {
    g.fillStyle = "#8a8a8a";
    g.fillRect(0, 0, 256, 256);
    speckle(g, 9000, 256, 256, ["#767676", "#9c9c9c", "#828282", "#a8a8a8"], 1.5);
  }, { srgb: false, rx: 2, ry: 2 });
  const vinylTex = makeTex(256, 256, (g) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, 256, 256);
    speckle(g, 7000, 256, 256, ["#6f6f6f", "#929292", "#7a7a7a"], 1.4);
    g.strokeStyle = "rgba(60,60,60,.55)";
    g.lineWidth = 2;
    g.setLineDash([7, 5]);
    g.strokeRect(14, 14, 228, 228);
  }, { srgb: false, rx: 1, ry: 1 });
  const rubberTex = makeTex(256, 256, (g) => {
    g.fillStyle = "#24262a";
    g.fillRect(0, 0, 256, 256);
    speckle(g, 4200, 256, 256, ["#31343a", "#1b1d20", "#3d4046", "#8a5a34", "#5d6a72"], 1.8);
  }, { rx: 2, ry: 2 });
  const knurlTex = makeTex(128, 128, (g) => {
    g.fillStyle = "#7a7a7a";
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "#4a4a4a";
    g.lineWidth = 2;
    for (let i = -128; i < 256; i += 8) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke();
      g.beginPath(); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke();
    }
  }, { srgb: false, rx: 10, ry: 1 });

  const turfTex = makeTex(256, 256, (g) => {
    g.fillStyle = "#3a6846";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) {
      g.strokeStyle = ["#487a54", "#2f5a3c", "#558a60", "#6b9a5e"][(Math.random() * 4) | 0];
      const x = Math.random() * 256, y = Math.random() * 256;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 3, y - 3 - Math.random() * 3); g.stroke();
    }
    g.fillStyle = "rgba(255,255,255,.85)";
    g.fillRect(0, 124, 256, 7);
  }, { rx: 5, ry: 2 });

  // Bumper-plate faces with circular lettering
  const plateFace = (label: string) => makeTex(256, 256, (g) => {
    g.fillStyle = "#141518";
    g.fillRect(0, 0, 256, 256);
    speckle(g, 900, 256, 256, ["#1d1f22", "#0e0f11", "#26282c"], 1.6);
    g.strokeStyle = "#3a3d42";
    g.lineWidth = 5;
    g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke();
    g.strokeStyle = "#e86a17";
    g.lineWidth = 3;
    g.beginPath(); g.arc(128, 128, 96, 0, 7); g.stroke();
    const ring = (text: string, radius: number, flip: boolean) => {
      g.fillStyle = "#e8e2d4";
      g.font = "900 25px Arial, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      const span = Math.PI * 0.92;
      for (let i = 0; i < text.length; i++) {
        const a = -Math.PI / 2 + (flip ? 1 : -1) * 0 + ((i / (text.length - 1)) - 0.5) * span * (flip ? -1 : 1) + (flip ? Math.PI : 0);
        g.save();
        g.translate(128 + Math.cos(a) * radius, 128 + Math.sin(a) * radius);
        g.rotate(a + (flip ? -Math.PI / 2 : Math.PI / 2));
        g.fillText(text[i], 0, 0);
        g.restore();
      }
    };
    ring("FORGE FITNESS", 76, false);
    ring(label, 76, true);
    g.fillStyle = "#2c2f34";
    g.beginPath(); g.arc(128, 128, 34, 0, 7); g.fill();
    g.strokeStyle = "#565b62";
    g.lineWidth = 4;
    g.beginPath(); g.arc(128, 128, 34, 0, 7); g.stroke();
    g.fillStyle = "#101114";
    g.beginPath(); g.arc(128, 128, 17, 0, 7); g.fill();
  });
  const plate20 = plateFace("20 KG");
  const plate10 = plateFace("10 KG");
  const dbCap = (num: string) => makeTex(128, 128, (g) => {
    g.fillStyle = "#17181b";
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "#e86a17";
    g.lineWidth = 4;
    g.beginPath(); g.arc(64, 64, 50, 0, 7); g.stroke();
    g.fillStyle = "#f2ecdf";
    g.font = "900 44px Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(num, 64, 58);
    g.font = "700 17px Arial, sans-serif";
    g.fillStyle = "#b9b0a0";
    g.fillText("KG", 64, 90);
  });

  const beltTex = makeTex(128, 128, (g) => {
    g.fillStyle = "#1e2023";
    g.fillRect(0, 0, 128, 128);
    speckle(g, 700, 128, 128, ["#282b2f", "#16181a"], 1.6);
    g.fillStyle = "rgba(232,106,23,.85)";
    g.fillRect(0, 60, 128, 5);
    g.fillStyle = "rgba(255,255,255,.16)";
    g.fillRect(8, 0, 3, 128);
    g.fillRect(117, 0, 3, 128);
  }, { rx: 1, ry: 4 });

  // Daylight skyline, layered for depth
  const skylineTex = makeTex(1024, 384, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, "#9fc6da");
    grad.addColorStop(0.5, "#d3e4e8");
    grad.addColorStop(0.82, "#f2e2c6");
    grad.addColorStop(1, "#f8ecd4");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 384);
    const sunGlow = g.createRadialGradient(820, 70, 6, 820, 70, 150);
    sunGlow.addColorStop(0, "rgba(255,248,224,.95)");
    sunGlow.addColorStop(0.25, "rgba(255,240,205,.55)");
    sunGlow.addColorStop(1, "rgba(255,240,205,0)");
    g.fillStyle = sunGlow;
    g.fillRect(620, 0, 404, 300);
    const layer = (cols: string[], minH: number, maxH: number, alpha: number, winA: number) => {
      let x = -14;
      while (x < 1038) {
        const bw = 44 + Math.random() * 92;
        const bh = minH + Math.random() * (maxH - minH);
        g.globalAlpha = alpha;
        g.fillStyle = cols[(Math.random() * cols.length) | 0];
        g.fillRect(x, 384 - bh, bw, bh);
        g.fillRect(x + bw * 0.3, 384 - bh - 8, bw * 0.4, 8);
        for (let wy = 384 - bh + 13; wy < 370; wy += 16) {
          for (let wx = x + 8; wx < x + bw - 10; wx += 15) {
            if (Math.random() < 0.52) {
              g.fillStyle = `rgba(242,250,252,${winA})`;
              g.fillRect(wx, wy, 6, 8);
            }
          }
        }
        x += bw + 5 + Math.random() * 20;
      }
      g.globalAlpha = 1;
    };
    layer(["#b4c6cc", "#c2d2d6"], 150, 330, 0.55, 0.35);   // hazy far towers
    layer(["#8fa8b4", "#a2b8c0", "#7e98a6"], 110, 270, 0.9, 0.7); // near blocks
    g.fillStyle = "rgba(120,110,92,.85)";
    g.fillRect(0, 376, 1024, 8);
  });

  const signTex = makeTex(1536, 384, (g) => {
    g.clearRect(0, 0, 1536, 384);
    g.textAlign = "center";
    g.fillStyle = "#191b1e";
    g.font = "900 150px Arial, sans-serif";
    g.fillText("FORGE FITNESS", 768, 168);
    g.fillStyle = "#e86a17";
    g.fillRect(368, 208, 800, 10);
    g.fillStyle = "#6d6252";
    g.font = "700 52px monospace";
    g.fillText("S T R E N G T H   &   C O N D I T I O N I N G", 768, 300);
  });

  const tvTex = makeTex(512, 288, (g) => {
    const grad = g.createLinearGradient(0, 0, 512, 288);
    grad.addColorStop(0, "#20242a");
    grad.addColorStop(1, "#121417");
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 288);
    g.fillStyle = "#e86a17";
    g.fillRect(36, 40, 64, 7);
    g.fillStyle = "#f5f0e4";
    g.font = "900 54px Arial, sans-serif";
    g.fillText("FORGE", 34, 122);
    g.fillStyle = "#e86a17";
    g.fillText("FITNESS", 34, 180);
    g.fillStyle = "#a89c88";
    g.font = "700 21px monospace";
    g.fillText("TRAIN BEYOND LIMITS", 36, 228);
    g.strokeStyle = "#d8d2c2";
    g.lineWidth = 7;
    g.beginPath(); g.moveTo(330, 150); g.lineTo(472, 150); g.stroke();
    g.fillStyle = "#d8d2c2";
    for (const px of [338, 356, 446, 464]) g.fillRect(px, 108, 9, 84);
  });

  const zoneSignTex = (text: string) => makeTex(640, 112, (g) => {
    g.fillStyle = "#1a1c1f";
    g.fillRect(0, 0, 640, 112);
    g.fillStyle = "#e86a17";
    g.fillRect(0, 100, 640, 12);
    g.fillStyle = "#f5f0e4";
    g.font = "900 54px Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text.split("").join(" "), 320, 52);
  });

  const contactTex = makeTex(256, 256, (g) => {
    const gr = g.createRadialGradient(128, 128, 8, 128, 128, 126);
    gr.addColorStop(0, "rgba(28,22,14,.85)");
    gr.addColorStop(0.55, "rgba(28,22,14,.42)");
    gr.addColorStop(1, "rgba(28,22,14,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
  });
  const glowTex = makeTex(256, 256, (g) => {
    const gr = g.createRadialGradient(128, 128, 4, 128, 128, 126);
    gr.addColorStop(0, "rgba(255,244,220,.9)");
    gr.addColorStop(0.4, "rgba(255,232,196,.34)");
    gr.addColorStop(1, "rgba(255,232,196,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
  });
  const dustTex = makeTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 1, 32, 32, 30);
    gr.addColorStop(0, "rgba(255,240,214,1)");
    gr.addColorStop(1, "rgba(255,240,214,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  });
  const shaftTex = makeTex(256, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "rgba(255,238,205,.85)");
    gr.addColorStop(1, "rgba(255,238,205,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    const side = g.createLinearGradient(0, 0, 256, 0);
    side.addColorStop(0, "rgba(0,0,0,1)");
    side.addColorStop(0.25, "rgba(0,0,0,0)");
    side.addColorStop(0.75, "rgba(0,0,0,0)");
    side.addColorStop(1, "rgba(0,0,0,1)");
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = side;
    g.fillRect(0, 0, 256, 256);
  });

  /* ---------- materials ---------- */
  const std = (opts: any) => new THREE.MeshStandardMaterial(opts);
  const phys = (opts: any) => new THREE.MeshPhysicalMaterial(opts);
  const M = {
    steel: std({ color: 0x9aa4ac, metalness: 0.85, roughness: 0.34, roughnessMap: powderTex, bumpMap: powderTex, bumpScale: 0.4, envMapIntensity: 1.0 }),
    darkSteel: std({ color: 0x2c3138, metalness: 0.65, roughness: 0.5, roughnessMap: powderTex, bumpMap: powderTex, bumpScale: 0.5 }),
    blackMetal: std({ color: 0x1a1c1f, metalness: 0.55, roughness: 0.52, roughnessMap: powderTex, bumpMap: powderTex, bumpScale: 0.6 }),
    chrome: std({ color: 0xdde6ea, metalness: 1.0, roughness: 0.14, envMapIntensity: 1.35 }),
    knurled: std({ color: 0xb9c2c8, metalness: 0.95, roughness: 0.42, bumpMap: knurlTex, bumpScale: 1.4, envMapIntensity: 1.1 }),
    orange: std({ color: 0xe86a17, metalness: 0.2, roughness: 0.44, roughnessMap: powderTex }),
    orangeGlow: std({ color: 0x3a1c05, emissive: 0xff8a2a, emissiveIntensity: 2.1, roughness: 0.5 }),
    screen: std({ color: 0x11161a, emissive: 0xbfd9e2, emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.2 }),
    rubber: std({ map: rubberTex, roughness: 0.96, bumpMap: rubberTex, bumpScale: 0.5 }),
    pad: phys({ color: 0x1e2024, roughness: 0.58, bumpMap: vinylTex, bumpScale: 0.7, clearcoat: 0.4, clearcoatRoughness: 0.5 }),
    wall: std({ map: plasterTex, roughness: 0.96, bumpMap: plasterTex, bumpScale: 0.35 }),
    concrete: std({ map: concreteTex, roughness: 0.92, bumpMap: concreteTex, bumpScale: 0.5 }),
    ceiling: std({ map: ceilingTex, roughness: 0.98 }),
    white: std({ color: 0xf7f4ec, roughness: 0.55 }),
    red: std({ color: 0xb3312a, roughness: 0.5, metalness: 0.25 }),
    green: std({ color: 0x4a7a52, roughness: 0.9 }),
    towel: std({ color: 0xf2ede0, roughness: 0.95 }),
    glass: phys({
      color: 0xd6e8ee, metalness: 0, roughness: 0.05,
      transparent: true, opacity: 0.15, depthWrite: false, envMapIntensity: 1.5,
    }),
    mirror: std({ color: 0xc7d6d8, metalness: 1.0, roughness: 0.06, envMapIntensity: 1.5 }),
  };
  const wood = std({ map: woodTex, roughness: 0.66, roughnessMap: woodRough, bumpMap: woodRough, bumpScale: 0.4 });
  const woodDeck = std({ map: woodDeckTex, roughness: 0.6, roughnessMap: woodRough, bumpMap: woodRough, bumpScale: 0.4 });
  const slats = std({ map: slatTex, roughness: 0.78, bumpMap: slatTex, bumpScale: 1.2 });
  const beltMat = std({ map: beltTex, roughness: 0.92 });
  // Bumper plates: [side, cap, cap] material sets
  const plateSide = std({ color: 0x151619, roughness: 0.82, bumpMap: rubberTex, bumpScale: 0.4 });
  const plateMats20 = [plateSide, std({ map: plate20, roughness: 0.78 }), std({ map: plate20, roughness: 0.78 })];
  const plateMats10 = [plateSide, std({ map: plate10, roughness: 0.78 }), std({ map: plate10, roughness: 0.78 })];
  const plateMatsFor = (r: number) => (r >= 0.4 ? plateMats20 : plateMats10);
  const dbMatsTop = [M.blackMetal, std({ map: dbCap("20"), roughness: 0.6 }), std({ map: dbCap("20"), roughness: 0.6 })];
  const dbMatsLow = [M.blackMetal, std({ map: dbCap("12"), roughness: 0.6 }), std({ map: dbCap("12"), roughness: 0.6 })];

  /* ---------- small builders (geometry-cached) ---------- */
  const world = new THREE.Group();
  scene.add(world);
  const geoCache = new Map<string, any>();
  const cached = (key: string, make: () => any) => {
    let g = geoCache.get(key);
    if (!g) { g = make(); geoCache.set(key, g); }
    return g;
  };

  function box(parent: any, mat: any, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) {
    const m = new THREE.Mesh(cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  /** Rounded-edge box (extruded rounded rect + bevel) so highlights roll. */
  function rbox(parent: any, mat: any, w: number, h: number, d: number, r: number, x: number, y: number, z: number, ry = 0) {
    const bev = Math.min(r, h / 2 - 0.001, w / 2 - 0.001, d / 2 - 0.001);
    const geo = cached(`r${w},${h},${d},${r}`, () => {
      const hw = w / 2 - bev, hd = d / 2 - bev, cr = Math.max(0.01, r - bev);
      const s = new THREE.Shape();
      s.moveTo(-hw + cr, -hd);
      s.lineTo(hw - cr, -hd); s.quadraticCurveTo(hw, -hd, hw, -hd + cr);
      s.lineTo(hw, hd - cr); s.quadraticCurveTo(hw, hd, hw - cr, hd);
      s.lineTo(-hw + cr, hd); s.quadraticCurveTo(-hw, hd, -hw, hd - cr);
      s.lineTo(-hw, -hd + cr); s.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);
      const g = new THREE.ExtrudeGeometry(s, {
        depth: Math.max(0.001, h - bev * 2), bevelEnabled: true,
        bevelThickness: bev, bevelSize: bev * 0.92, bevelSegments: 2, curveSegments: 5,
      });
      g.rotateX(-Math.PI / 2);
      g.translate(0, bev, 0);
      return g;
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y - h / 2, z);
    m.rotation.y = ry;
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function cyl(parent: any, mat: any, rt: number, rb: number, h: number, x: number, y: number, z: number, seg = 20) {
    const m = new THREE.Mesh(cached(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function group(parent: any, x: number, y: number, z: number, ry = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    parent.add(g);
    return g;
  }
  const contactMat = new THREE.MeshBasicMaterial({
    map: contactTex, transparent: true, depthWrite: false, opacity: 0.5,
  });
  let contactY = 0.012;
  function contact(parent: any, x: number, z: number, w: number, d: number, opacity = 0.5, y?: number) {
    const m = new THREE.Mesh(
      cached(`p${w},${d}`, () => new THREE.PlaneGeometry(w, d)),
      opacity === 0.5 ? contactMat : contactMat.clone()
    );
    if (opacity !== 0.5) (m.material as any).opacity = opacity;
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y ?? contactY, z);
    m.renderOrder = 1;
    contactY += 0.0004; // avoid z-fighting between overlapping decals
    parent.add(m);
    return m;
  }

  function barbell(parent: any, x: number, y: number, z: number, ry = 0, plateR = [0.45, 0.4, 0.34]) {
    const g = group(parent, x, y, z, ry);
    const shaft = cyl(g, M.knurled, 0.024, 0.024, 1.32, 0, 0, 0, 14);
    shaft.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) {
      const sleeve = cyl(g, M.chrome, 0.026, 0.026, 0.46, s * 0.88, 0, 0, 14);
      sleeve.rotation.z = Math.PI / 2;
      const collar = cyl(g, M.darkSteel, 0.045, 0.045, 0.05, s * 0.68, 0, 0, 14);
      collar.rotation.z = Math.PI / 2;
      let px = s * 0.76;
      for (const r of plateR) {
        const p = cyl(g, plateMatsFor(r), r, r, 0.075, px, 0, 0, 36);
        p.rotation.z = Math.PI / 2;
        px += s * 0.088;
      }
      const clip = cyl(g, M.orange, 0.04, 0.04, 0.04, px, 0, 0, 12);
      clip.rotation.z = Math.PI / 2;
    }
    return g;
  }

  function kettlebell(parent: any, x: number, y: number, z: number, s = 1, mat: any = M.blackMetal) {
    const g = group(parent, x, y, z);
    const body = new THREE.Mesh(cached(`kb${s}`, () => new THREE.SphereGeometry(0.16 * s, 24, 18)), mat);
    body.scale.y = 0.92;
    body.position.y = 0.15 * s;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const flat = cyl(g, mat, 0.1 * s, 0.12 * s, 0.03, 0, 0.015, 0, 18);
    flat.castShadow = false;
    const handle = new THREE.Mesh(
      cached(`kh${s}`, () => new THREE.TorusGeometry(0.11 * s, 0.028 * s, 12, 24, Math.PI)), M.darkSteel
    );
    handle.position.y = 0.27 * s;
    handle.castShadow = true;
    g.add(handle);
    contact(g, 0, 0, 0.55 * s, 0.55 * s, 0.42, 0.006);
    return g;
  }

  function bottle(parent: any, x: number, y: number, z: number, colour = 0x3d6a80) {
    const g = group(parent, x, y, z);
    cyl(g, std({ color: colour, roughness: 0.35, metalness: 0.4 }), 0.035, 0.04, 0.22, 0, 0.11, 0, 14);
    cyl(g, M.blackMetal, 0.02, 0.028, 0.05, 0, 0.245, 0, 12);
    return g;
  }
  function gymBag(parent: any, x: number, z: number, ry: number, colour = 0x23262b) {
    const g = group(parent, x, 0, z, ry);
    rbox(g, std({ color: colour, roughness: 0.85, bumpMap: vinylTex, bumpScale: 0.4 }), 0.62, 0.3, 0.3, 0.09, 0, 0.15, 0);
    const strap = new THREE.Mesh(
      cached("strap", () => new THREE.TorusGeometry(0.17, 0.022, 8, 20, Math.PI)), M.blackMetal
    );
    strap.position.y = 0.3;
    strap.rotation.y = Math.PI / 2;
    strap.castShadow = true;
    g.add(strap);
    box(g, M.orange, 0.63, 0.05, 0.31, 0, 0.1, 0).castShadow = false;
    contact(g, 0, 0, 0.95, 0.6, 0.45);
    return g;
  }

  /* ---------- room shell ---------- */
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 24),
    phys({
      map: floorTex, roughnessMap: floorRough, roughness: 1.0,
      bumpMap: floorRough, bumpScale: 0.6,
      clearcoat: 0.32, clearcoatRoughness: 0.38, envMapIntensity: 0.85,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  world.add(floor);

  const outside = new THREE.Mesh(
    new THREE.CircleGeometry(80, 40),
    std({ color: 0xcabfa9, roughness: 1, bumpMap: plasterTex, bumpScale: 0.8 })
  );
  outside.rotation.x = -Math.PI / 2;
  outside.position.y = -0.03;
  outside.receiveShadow = true;
  world.add(outside);

  // Ceiling + beams + white linear lights with soft glow pools
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(36, 24), M.ceiling);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 6;
  world.add(ceiling);
  const stripMat = std({ color: 0x333333, emissive: 0xfff6e6, emissiveIntensity: 3.4, roughness: 0.5 });
  const stripGlowMat = new THREE.MeshBasicMaterial({
    map: glowTex, transparent: true, opacity: 0.32, depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (const bz of [-9, -4.5, 0, 4.5, 9]) {
    box(world, M.blackMetal, 36, 0.3, 0.4, 0, 5.86, bz).castShadow = false;
    for (const lx of [-12, 0, 12]) {
      box(world, M.darkSteel, 8.7, 0.09, 0.3, lx, 5.72, bz).castShadow = false;
      box(world, stripMat, 8.5, 0.05, 0.18, lx, 5.67, bz).castShadow = false;
      if (!weak) {
        const glow = new THREE.Mesh(cached("sglow", () => new THREE.PlaneGeometry(10.5, 2.6)), stripGlowMat);
        glow.rotation.x = Math.PI / 2;
        glow.position.set(lx, 5.58, bz);
        glow.renderOrder = 3;
        world.add(glow);
      }
    }
  }
  // AC duct run + vents
  box(world, M.steel, 30, 0.42, 0.85, 0, 5.52, 2.25).castShadow = false;
  for (let vx = -13.5; vx <= 13.5; vx += 3) {
    box(world, M.darkSteel, 1.1, 0.06, 0.6, vx, 5.29, 2.25).castShadow = false;
  }

  // Back wall with wood-slat flanks + big sign
  box(world, M.wall, 36, 6, 0.3, 0, 3, -12.15);
  box(world, slats, 7, 6, 0.12, -14.2, 3, -11.94).castShadow = false;
  box(world, slats, 7, 6, 0.12, 14.2, 3, -11.94).castShadow = false;
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(13, 3.25),
    new THREE.MeshBasicMaterial({ map: signTex, transparent: true })
  );
  sign.position.set(0, 4.05, -11.96);
  world.add(sign);

  // Left wall + real-reflection mirror + zone sign + split AC units
  box(world, M.wall, 0.3, 6, 24, -18.15, 3, 0);
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.4), M.mirror);
  mirror.rotation.y = Math.PI / 2;
  mirror.position.set(-17.97, 2.5, -2);
  world.add(mirror);
  box(world, M.blackMetal, 0.06, 0.08, 13.2, -17.96, 3.74, -2).castShadow = false;
  box(world, M.blackMetal, 0.06, 0.08, 13.2, -17.96, 1.26, -2).castShadow = false;
  const strengthSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 0.6),
    std({ map: zoneSignTex("STRENGTH"), roughness: 0.6 })
  );
  strengthSign.rotation.y = Math.PI / 2;
  strengthSign.position.set(-17.96, 4.35, -2);
  world.add(strengthSign);
  for (const az of [-7.5, 3.5]) {
    rbox(world, M.white, 0.28, 0.34, 1.15, 0.06, -17.8, 5.15, az);
    box(world, M.darkSteel, 0.05, 0.1, 1.0, -17.63, 5.06, az).castShadow = false;
  }

  // Right wall: window band onto the daylight skyline
  box(world, M.wall, 0.3, 2.1, 24, 18.15, 1.05, 0);
  box(world, M.wall, 0.3, 0.9, 24, 18.15, 5.55, 0);
  const skyline = new THREE.Mesh(
    new THREE.PlaneGeometry(23, 3),
    std({ map: skylineTex, emissive: 0xffffff, emissiveMap: skylineTex, emissiveIntensity: 0.62, roughness: 0.4 })
  );
  skyline.rotation.y = -Math.PI / 2;
  skyline.position.set(18.05, 3.6, 0);
  world.add(skyline);
  for (let z = -11.5; z <= 11.5; z += 2.3) box(world, M.blackMetal, 0.12, 3.1, 0.12, 18, 3.6, z);
  box(world, M.blackMetal, 0.12, 0.1, 23.4, 18, 2.12, 0).castShadow = false;
  box(world, M.blackMetal, 0.12, 0.1, 23.4, 18, 5.08, 0).castShadow = false;
  const cardioSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 0.5),
    std({ map: zoneSignTex("CARDIO"), roughness: 0.6 })
  );
  cardioSign.rotation.y = -Math.PI / 2;
  cardioSign.position.set(17.96, 5.55, -2);
  world.add(cardioSign);

  // Sun shafts slanting in from the window wall (desktop only, subtle)
  if (!weak) {
    const shaftMat = new THREE.MeshBasicMaterial({
      map: shaftTex, transparent: true, opacity: 0.1, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    for (const sz of [-6, 1.5]) {
      const shaft = new THREE.Mesh(new THREE.PlaneGeometry(13, 5.4), shaftMat);
      shaft.geometry.rotateY(Math.PI / 2);
      shaft.position.set(11.8, 2.75, sz);
      shaft.rotation.z = -0.33;
      shaft.renderOrder = 4;
      world.add(shaft);
    }
  }

  // Front facade: glass panels either side of a wide entrance opening
  for (const s of [-1, 1]) {
    box(world, M.wall, 12, 0.9, 0.3, s * 12, 5.55, 12.15);
    box(world, M.wall, 12, 0.5, 0.3, s * 12, 0.25, 12.15);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 4.6), M.glass);
    glass.position.set(s * 12, 2.8, 12.12);
    glass.rotation.y = Math.PI;
    world.add(glass);
    for (let i = 0; i <= 4; i++) {
      box(world, M.blackMetal, 0.12, 4.6, 0.12, s * (6.4 + i * 2.8), 2.8, 12.12).castShadow = false;
    }
    box(world, M.blackMetal, 12, 0.12, 0.12, s * 12, 5.08, 12.12).castShadow = false;
    box(world, M.blackMetal, 12, 0.1, 0.12, s * 12, 0.55, 12.12).castShadow = false;
  }
  box(world, M.wall, 12.4, 1.5, 0.34, 0, 5.25, 12.15);
  const extSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 2.15),
    new THREE.MeshBasicMaterial({ map: signTex, transparent: true })
  );
  extSign.position.set(0, 5.3, 12.36);
  world.add(extSign);
  box(world, M.orangeGlow, 12.4, 0.06, 0.06, 0, 4.47, 12.3).castShadow = false;

  // Wall clock showing real Karachi time
  const clockG = group(world, -10.5, 4.4, -11.93);
  const clockFace = cyl(clockG, M.white, 0.42, 0.42, 0.06, 0, 0, 0, 36);
  clockFace.rotation.x = Math.PI / 2;
  const clockRim = new THREE.Mesh(cached("crim", () => new THREE.TorusGeometry(0.42, 0.035, 10, 40)), M.blackMetal);
  clockRim.position.z = 0.03;
  clockG.add(clockRim);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    box(clockG, M.blackMetal, 0.025, i % 3 === 0 ? 0.09 : 0.05, 0.02,
      Math.sin(a) * 0.35, Math.cos(a) * 0.35, 0.04).rotation.z = -a;
  }
  const mkHand = (len: number, wdt: number, mat: any) => {
    const pivot = group(clockG, 0, 0, 0.055);
    box(pivot, mat, wdt, len, 0.015, 0, len / 2 - 0.04, 0).castShadow = false;
    return pivot;
  };
  const hourHand = mkHand(0.22, 0.045, M.blackMetal);
  const minHand = mkHand(0.33, 0.032, M.blackMetal);
  const secHand = mkHand(0.36, 0.014, M.orange);
  let karachiSecs = 0;
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Karachi", hour: "numeric", minute: "numeric", second: "numeric", hour12: false,
    }).formatToParts(new Date());
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value || 0);
    karachiSecs = (get("hour") % 24) * 3600 + get("minute") * 60 + get("second");
  } catch { /* clock just starts at midnight */ }

  // TV with promo graphic + double door
  box(world, M.blackMetal, 2.6, 1.5, 0.08, 11.5, 4.1, -11.94);
  const tv = new THREE.Mesh(
    new THREE.PlaneGeometry(2.42, 1.32),
    std({ map: tvTex, emissive: 0xffffff, emissiveMap: tvTex, emissiveIntensity: 0.85, roughness: 0.3 })
  );
  tv.position.set(11.5, 4.1, -11.89);
  world.add(tv);
  box(world, M.darkSteel, 2.2, 3.1, 0.1, 7.5, 1.55, -11.95);
  box(world, M.steel, 0.7, 0.05, 0.06, 7.05, 1.5, -11.87);
  box(world, M.steel, 0.7, 0.05, 0.06, 7.95, 1.5, -11.87);

  // Columns with orange band + base shadow
  for (const [cx, cz] of [[-9, -6], [9, -6], [-9, 6], [9, 6]] as const) {
    box(world, M.concrete, 0.55, 6, 0.55, cx, 3, cz);
    box(world, M.orange, 0.6, 0.24, 0.6, cx, 2.05, cz);
    box(world, M.blackMetal, 0.62, 0.18, 0.62, cx, 0.09, cz);
    contact(world, cx, cz, 1.7, 1.7, 0.42);
  }

  // Ceiling fans (animated)
  const fans: any[] = [];
  for (const [fx, fz] of [[-9, 0], [9, 0], [0, -7]] as const) {
    const fan = group(world, fx, 5.5, fz);
    cyl(fan, M.darkSteel, 0.04, 0.04, 0.65, 0, 0.32, 0, 10);
    const rotor = group(fan, 0, 0, 0);
    cyl(rotor, M.blackMetal, 0.16, 0.16, 0.14, 0, 0, 0, 14);
    for (let i = 0; i < 3; i++) {
      const holder = group(rotor, 0, 0, 0, (i * Math.PI * 2) / 3);
      const blade = box(holder, M.darkSteel, 1.5, 0.03, 0.3, 0.85, 0, 0);
      blade.rotation.x = 0.16;
    }
    fans.push(rotor);
  }

  /* ---------- Performance Zone (rotating platform) ---------- */
  contact(world, 0, 0, 9.6, 9.6, 0.5);
  const spill = new THREE.Mesh(
    cached("spill", () => new THREE.PlaneGeometry(10.5, 10.5)),
    new THREE.MeshBasicMaterial({
      map: glowTex, color: 0xff8a2a, transparent: true, opacity: 0.22,
      depthWrite: false, blending: THREE.AdditiveBlending,
    })
  );
  spill.rotation.x = -Math.PI / 2;
  spill.position.y = 0.02;
  spill.renderOrder = 2;
  world.add(spill);
  const platform = group(world, 0, 0, 0);
  cyl(platform, M.blackMetal, 3.65, 3.8, 0.18, 0, 0.09, 0, 64);
  const deck = cyl(platform, woodDeck, 3.55, 3.55, 0.07, 0, 0.2, 0, 64);
  deck.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.62, 0.028, 10, 90), M.orangeGlow);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.2;
  platform.add(rim);
  rbox(platform, wood, 2.6, 0.12, 1.1, 0.04, 0, 0.3, 0);
  box(platform, M.rubber, 0.7, 0.13, 1.1, -0.95, 0.3, 0);
  box(platform, M.rubber, 0.7, 0.13, 1.1, 0.95, 0.3, 0);
  barbell(platform, 0, 0.82, 0, 0.35);
  box(platform, M.blackMetal, 0.12, 0.45, 0.12, -0.95, 0.49, 0.33);
  box(platform, M.blackMetal, 0.12, 0.45, 0.12, 0.95, 0.49, -0.33);
  kettlebell(platform, 1.9, 0.24, 1.4, 1.25, M.orange);
  kettlebell(platform, -2.1, 0.24, -1.2, 1.05);
  kettlebell(platform, -1.6, 0.24, 1.9, 0.85);
  kettlebell(platform, 2.3, 0.24, -1.1, 0.95);
  // Chalk bowl stand beside the platform
  const chalk = group(world, 4.6, 0, 2.6);
  cyl(chalk, M.darkSteel, 0.035, 0.035, 0.85, 0, 0.42, 0, 10);
  cyl(chalk, M.blackMetal, 0.3, 0.34, 0.05, 0, 0.03, 0, 20);
  const bowl = cyl(chalk, M.steel, 0.3, 0.18, 0.18, 0, 0.93, 0, 24);
  bowl.castShadow = true;
  cyl(chalk, M.white, 0.26, 0.26, 0.04, 0, 1.0, 0, 24).castShadow = false;
  contact(world, 4.6, 2.6, 0.9, 0.9, 0.42);

  /* ---------- Strength zone ---------- */
  function squatRack(x: number, z: number) {
    const g = group(world, x, 0, z, Math.PI / 2);
    for (const [ux, uz] of [[-0.75, -0.55], [0.75, -0.55], [-0.75, 0.55], [0.75, 0.55]] as const) {
      box(g, M.blackMetal, 0.1, 2.35, 0.1, ux, 1.17, uz);
      box(g, M.orange, 0.34, 0.07, 0.34, ux, 0.035, uz);
      for (let hy = 0.5; hy < 2.2; hy += 0.24) { // upright holes
        box(g, M.darkSteel, 0.04, 0.04, 0.02, ux, hy, uz + (uz > 0 ? 0.055 : -0.055)).castShadow = false;
      }
    }
    box(g, M.blackMetal, 1.6, 0.1, 0.1, 0, 2.35, -0.55);
    box(g, M.blackMetal, 1.6, 0.1, 0.1, 0, 2.35, 0.55);
    box(g, M.blackMetal, 0.1, 0.1, 1.2, -0.75, 2.35, 0);
    box(g, M.blackMetal, 0.1, 0.1, 1.2, 0.75, 2.35, 0);
    const pullup = cyl(g, M.knurled, 0.025, 0.025, 1.5, 0, 2.28, 0.55, 10);
    pullup.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) { // J-hooks + safety arms
      box(g, M.orange, 0.09, 0.16, 0.2, s * 0.75, 1.46, 0.62);
      box(g, M.darkSteel, 0.07, 0.07, 0.85, s * 0.75, 0.72, 0.1);
    }
    barbell(g, 0, 1.52, 0.62, 0, [0.45, 0.38]);
    for (const s of [-1, 1]) {
      const peg = cyl(g, M.chrome, 0.028, 0.028, 0.42, s * 0.86, 0.55, -0.55, 10);
      peg.rotation.z = Math.PI / 2;
      const p = cyl(g, plateMats20, 0.42, 0.42, 0.07, s * 0.82, 0.55, -0.55, 36);
      p.rotation.z = Math.PI / 2;
      const p2 = cyl(g, plateMats10, 0.34, 0.34, 0.06, s * 0.93, 0.55, -0.55, 36);
      p2.rotation.z = Math.PI / 2;
    }
    contact(g, 0, 0, 2.6, 2.2, 0.46);
    return g;
  }
  squatRack(-16.4, -6);
  squatRack(-16.4, -2);
  squatRack(-16.4, 2);

  function bench(x: number, z: number, ry: number, towel = false) {
    const g = group(world, x, 0, z, ry);
    rbox(g, M.pad, 0.34, 0.11, 1.3, 0.045, 0, 0.47, 0);
    box(g, M.darkSteel, 0.08, 0.42, 0.08, 0, 0.21, -0.5);
    box(g, M.darkSteel, 0.08, 0.42, 0.08, 0, 0.21, 0.5);
    box(g, M.darkSteel, 0.55, 0.06, 0.12, 0, 0.03, -0.5);
    box(g, M.darkSteel, 0.55, 0.06, 0.12, 0, 0.03, 0.5);
    if (towel) {
      const t = rbox(g, M.towel, 0.3, 0.035, 0.55, 0.015, 0.02, 0.545, -0.25, 0.12);
      t.castShadow = false;
    }
    contact(g, 0, 0, 1.1, 1.9, 0.42);
    return g;
  }
  bench(-13.6, -4.6, 0.15, true);
  bench(-13.6, 0.4, -0.1);
  bench(-13.2, 4.6, Math.PI / 2);
  bottle(world, -13.1, 0, -3.9, 0xe86a17);
  gymBag(world, -12.9, 1.15, 0.5);

  // Dumbbell rack along the back-left wall, numbered end caps
  const dbRack = group(world, -11.5, 0, -11.2);
  box(dbRack, M.blackMetal, 5.6, 0.08, 0.55, 0, 0.95, 0);
  box(dbRack, M.blackMetal, 5.6, 0.08, 0.55, 0, 0.5, 0.12);
  for (const lx of [-2.6, 0, 2.6]) box(dbRack, M.blackMetal, 0.1, 1.0, 0.6, lx, 0.5, 0.05);
  for (let i = 0; i < 9; i++) {
    const dx = -2.4 + i * 0.6;
    for (const [ty, tz, s, mats] of [[1.12, 0, 1, dbMatsTop], [0.67, 0.12, 0.8, dbMatsLow]] as const) {
      const handle = cyl(dbRack, M.knurled, 0.022, 0.022, 0.34 * s, dx, ty, tz, 10);
      handle.rotation.x = Math.PI / 2;
      for (const e of [-1, 1]) {
        const head = cyl(dbRack, mats, 0.115 * s, 0.115 * s, 0.1, dx, ty, tz + e * 0.17 * s, 6);
        head.rotation.x = Math.PI / 2;
      }
    }
  }
  contact(dbRack, 0, 0.1, 6.4, 1.5, 0.46);

  // Deadlift platform + plate tree
  rbox(world, wood, 3.2, 0.09, 2.4, 0.03, -11.5, 0.045, 7.6);
  box(world, M.rubber, 0.8, 0.1, 2.4, -12.7, 0.05, 7.6);
  box(world, M.rubber, 0.8, 0.1, 2.4, -10.3, 0.05, 7.6);
  barbell(world, -11.5, 0.55, 7.6, 0.06);
  contact(world, -11.5, 7.6, 4.1, 3.2, 0.44);
  const tree = group(world, -15.8, 0, 6.4);
  box(tree, M.blackMetal, 0.12, 1.35, 0.12, 0, 0.67, 0);
  box(tree, M.blackMetal, 0.7, 0.07, 0.7, 0, 0.035, 0);
  [0.45, 0.38, 0.3].forEach((r, i) => {
    for (const s of [-1, 1]) {
      const peg = cyl(tree, M.chrome, 0.026, 0.026, 0.4, s * 0.3, 0.35 + i * 0.42, 0, 10);
      peg.rotation.z = Math.PI / 2;
      const p = cyl(tree, plateMatsFor(r), r, r, 0.07, s * 0.34, 0.35 + i * 0.42, 0, 36);
      p.rotation.z = Math.PI / 2;
    }
  });
  contact(tree, 0, 0, 1.6, 1.6, 0.44);

  /* ---------- Cardio zone ---------- */
  function treadmill(x: number, z: number) {
    const g = group(world, x, 0, z, -Math.PI / 2);
    rbox(g, M.blackMetal, 0.85, 0.22, 2.0, 0.06, 0, 0.16, 0);
    const belt = box(g, beltMat, 0.55, 0.04, 1.55, 0, 0.29, 0.12);
    belt.castShadow = false;
    box(g, M.orange, 0.85, 0.1, 0.35, 0, 0.3, -0.82);
    for (const s of [-1, 1]) {
      box(g, M.rubber, 0.13, 0.03, 1.5, s * 0.35, 0.285, 0.12).castShadow = false;
      const post = box(g, M.darkSteel, 0.07, 1.25, 0.07, s * 0.36, 0.85, -0.8);
      post.rotation.x = 0.18;
      const rail = cyl(g, M.steel, 0.025, 0.025, 0.85, s * 0.4, 1.18, -0.42, 10);
      rail.rotation.x = Math.PI / 2;
      const grip = cyl(g, M.rubber, 0.032, 0.032, 0.3, s * 0.4, 1.18, -0.14, 10);
      grip.rotation.x = Math.PI / 2;
    }
    const console_ = rbox(g, M.blackMetal, 0.8, 0.5, 0.09, 0.04, 0, 1.52, -0.92);
    console_.rotation.x = -0.28;
    const scr = box(g, M.screen, 0.62, 0.34, 0.03, 0, 1.54, -0.87);
    scr.rotation.x = -0.28;
    scr.castShadow = false;
    contact(g, 0, 0, 1.5, 2.7, 0.46);
    return g;
  }
  treadmill(16.2, -6.4);
  treadmill(16.2, -3.6);
  treadmill(16.2, -0.8);
  treadmill(16.2, 2.0);
  bottle(world, 15.6, 0, -2.2);

  const flywheels: any[] = [];
  function elliptical(x: number, z: number) {
    const g = group(world, x, 0, z, -Math.PI / 2);
    rbox(g, M.blackMetal, 0.6, 0.18, 1.7, 0.05, 0, 0.12, 0.1);
    const wheel = cyl(g, M.darkSteel, 0.34, 0.34, 0.16, 0, 0.42, -0.62, 28);
    wheel.rotation.z = Math.PI / 2;
    const hub = cyl(g, M.orange, 0.09, 0.09, 0.19, 0, 0.42, -0.62, 16);
    hub.rotation.z = Math.PI / 2;
    flywheels.push(wheel);
    const post = box(g, M.darkSteel, 0.08, 1.35, 0.08, 0, 0.95, -0.72);
    post.rotation.x = 0.22;
    rbox(g, M.blackMetal, 0.55, 0.4, 0.08, 0.04, 0, 1.66, -0.88).rotation.x = -0.25;
    box(g, M.screen, 0.42, 0.26, 0.03, 0, 1.67, -0.84).castShadow = false;
    for (const s of [-1, 1]) {
      rbox(g, M.pad, 0.16, 0.05, 0.42, 0.02, s * 0.2, 0.34, 0.35);
      const arm = cyl(g, M.steel, 0.022, 0.022, 0.95, s * 0.34, 1.05, -0.45, 8);
      arm.rotation.x = 0.5;
      const grip = cyl(g, M.rubber, 0.03, 0.03, 0.34, s * 0.34, 1.42, -0.68, 8);
      grip.rotation.x = 0.5;
    }
    contact(g, 0, 0, 1.3, 2.4, 0.44);
    return g;
  }
  elliptical(13.4, 4.6);
  elliptical(13.4, 6.6);

  function rower(x: number, z: number, ry: number) {
    const g = group(world, x, 0, z, ry);
    box(g, M.darkSteel, 0.14, 0.1, 2.3, 0, 0.32, 0.35);
    rbox(g, M.pad, 0.34, 0.07, 0.32, 0.03, 0, 0.42, 0.55);
    const fan = cyl(g, M.blackMetal, 0.3, 0.3, 0.24, 0, 0.42, -0.85, 28);
    fan.rotation.z = Math.PI / 2;
    const fanRing = new THREE.Mesh(cached("fring", () => new THREE.TorusGeometry(0.24, 0.02, 8, 32)), M.darkSteel);
    fanRing.position.set(0.13, 0.42, -0.85);
    fanRing.rotation.y = Math.PI / 2;
    g.add(fanRing);
    box(g, M.orange, 0.5, 0.08, 0.3, 0, 0.06, -0.85);
    box(g, M.darkSteel, 0.5, 0.06, 0.12, 0, 0.05, 1.45);
    contact(g, 0, 0.3, 1.1, 3.0, 0.42);
    return g;
  }
  rower(12.6, -7.6, Math.PI / 2);
  rower(12.6, -9.4, Math.PI / 2);

  // Leg press facing the windows
  const legPress = group(world, 12.7, 0, -2.6, -Math.PI / 2);
  for (const s of [-1, 1]) {
    const rail = box(legPress, M.chrome, 0.06, 0.06, 1.9, s * 0.42, 0.85, 0.1);
    rail.rotation.x = -0.62;
    box(legPress, M.blackMetal, 0.09, 1.5, 0.09, s * 0.5, 0.75, -0.75);
    box(legPress, M.blackMetal, 0.09, 0.5, 0.09, s * 0.5, 0.25, 0.85);
    const horn = cyl(legPress, M.chrome, 0.028, 0.028, 0.45, s * 0.72, 1.28, -0.42, 10);
    horn.rotation.z = Math.PI / 2;
    const lp = cyl(legPress, plateMats20, 0.42, 0.42, 0.07, s * 0.68, 1.28, -0.42, 36);
    lp.rotation.z = Math.PI / 2;
  }
  const sledPlate2 = rbox(legPress, M.darkSteel, 0.95, 1.05, 0.09, 0.04, 0, 1.05, -0.28);
  sledPlate2.rotation.x = -0.62;
  rbox(legPress, M.pad, 0.55, 0.12, 0.55, 0.04, 0, 0.42, 0.72).rotation.x = 0.18;
  rbox(legPress, M.pad, 0.55, 0.75, 0.12, 0.04, 0, 0.78, 1.02).rotation.x = 0.42;
  contact(legPress, 0, 0.1, 1.9, 2.8, 0.46);

  // Functional trainer (cable machine) against the right wall
  const cable = group(world, 17.0, 0, 5.9, -Math.PI / 2);
  for (const s of [-1, 1]) {
    box(cable, M.blackMetal, 0.12, 2.35, 0.12, s * 0.85, 1.17, 0);
    box(cable, M.blackMetal, 0.5, 0.07, 0.95, s * 0.85, 0.035, 0.1);
    // weight stack: thin plates + selector pin
    for (let i = 0; i < 11; i++) {
      box(cable, i % 2 ? M.darkSteel : M.blackMetal, 0.34, 0.055, 0.42, s * 0.85, 0.22 + i * 0.068, -0.18).castShadow = false;
    }
    const pin = cyl(cable, M.orange, 0.018, 0.018, 0.2, s * 0.85, 0.62, 0.08, 8);
    pin.rotation.x = Math.PI / 2;
    // carriage + pulley + cable + handle
    rbox(cable, M.darkSteel, 0.2, 0.3, 0.2, 0.04, s * 0.85, 1.72, 0.12);
    const pulley = cyl(cable, M.steel, 0.09, 0.09, 0.04, s * 0.85, 1.72, 0.26, 20);
    pulley.rotation.x = Math.PI / 2;
    const wire = cyl(cable, M.darkSteel, 0.008, 0.008, 0.85, s * 0.85, 1.3, 0.3, 6);
    wire.rotation.x = 0.24;
    wire.castShadow = false;
    const handle = new THREE.Mesh(
      cached("chandle", () => new THREE.TorusGeometry(0.09, 0.018, 8, 18, Math.PI)), M.rubber
    );
    handle.position.set(s * 0.85, 0.92, 0.42);
    handle.rotation.z = Math.PI;
    handle.castShadow = true;
    cable.add(handle);
  }
  box(cable, M.blackMetal, 1.85, 0.12, 0.12, 0, 2.38, 0);
  const cablePullup = cyl(cable, M.knurled, 0.025, 0.025, 1.7, 0, 2.3, 0.3, 10);
  cablePullup.rotation.z = Math.PI / 2;
  box(cable, M.orange, 1.85, 0.07, 0.14, 0, 2.2, 0).castShadow = false;
  contact(cable, 0, 0.1, 2.5, 1.7, 0.46);

  /* ---------- Functional turf ---------- */
  const turf = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 3.6),
    std({ map: turfTex, roughness: 0.97, bumpMap: turfTex, bumpScale: 0.8 })
  );
  turf.rotation.x = -Math.PI / 2;
  turf.position.set(0, 0.015, -9.9);
  turf.receiveShadow = true;
  world.add(turf);
  box(world, M.orange, 11, 0.03, 0.06, 0, 0.02, -8.12).castShadow = false;
  for (const cx of [-4.6, -1.8, 1.0, 3.8]) { // training cones
    const cone = cyl(world, M.orange, 0.02, 0.11, 0.3, cx, 0.17, -8.55, 16);
    cone.castShadow = true;
    box(world, M.orange, 0.24, 0.025, 0.24, cx, 0.03, -8.55).castShadow = false;
    contact(world, cx, -8.55, 0.42, 0.42, 0.38, 0.032);
  }

  const sled = group(world, -3.6, 0, -9.9, 0.2);
  box(sled, M.darkSteel, 0.7, 0.08, 1.0, 0, 0.1, 0);
  for (const s of [-1, 1]) {
    box(sled, M.steel, 0.06, 0.06, 1.15, s * 0.3, 0.04, 0);
    const post = cyl(sled, M.steel, 0.03, 0.03, 0.85, s * 0.28, 0.5, -0.35, 10);
    post.rotation.x = 0.35;
    const grip = cyl(sled, M.rubber, 0.04, 0.04, 0.3, s * 0.28, 0.86, -0.5, 10);
    grip.rotation.x = 0.35;
  }
  const sledPlate = cyl(sled, plateMats20, 0.4, 0.4, 0.08, 0, 0.45, 0.15, 36);
  sledPlate.rotation.x = Math.PI / 2;
  contact(sled, 0, 0, 1.3, 1.7, 0.44, 0.032);

  const kbMats = [M.blackMetal, M.orange, M.blackMetal, M.darkSteel, M.orange];
  kbMats.forEach((m, i) => kettlebell(world, 1.6 + i * 0.75, 0.02, -10.9, 0.85 + (i % 3) * 0.22, m));
  rbox(world, wood, 0.75, 0.6, 0.75, 0.03, 5.9, 0.3, -9.7);
  rbox(world, wood, 0.62, 0.5, 0.62, 0.03, 5.9, 0.85, -9.7);
  rbox(world, M.orange, 0.5, 0.4, 0.5, 0.03, 5.9, 1.3, -9.7);
  contact(world, 5.9, -9.7, 1.4, 1.4, 0.44, 0.032);
  box(world, M.blackMetal, 0.5, 0.35, 0.18, -0.4, 0.18, -11.5);
  for (const s of [-1, 1]) {
    const pts = [
      new THREE.Vector3(-0.4 + s * 0.15, 0.16, -11.4),
      new THREE.Vector3(-0.4 + s * 0.75, 0.06, -10.4),
      new THREE.Vector3(-0.4 + s * 0.25, 0.06, -9.5),
      new THREE.Vector3(-0.4 + s * 0.85, 0.06, -8.6),
    ];
    const rope = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.045, 9),
      std({ color: 0x2c2f33, roughness: 0.92, bumpMap: knurlTex, bumpScale: 0.8 })
    );
    rope.castShadow = true;
    rope.receiveShadow = true;
    world.add(rope);
  }

  // Heavy bags (animated sway) with stitched bands
  const bags: any[] = [];
  const bagFrame = group(world, -7.6, 0, -9.9);
  for (const s of [-1, 1]) box(bagFrame, M.blackMetal, 0.12, 2.7, 0.12, s * 1.3, 1.35, 0);
  box(bagFrame, M.blackMetal, 2.8, 0.12, 0.12, 0, 2.7, 0);
  for (const bx of [-0.65, 0.65]) {
    const pivot = group(bagFrame, bx, 2.64, 0);
    for (let ci = 0; ci < 3; ci++) {
      const chain = cyl(pivot, M.steel, 0.012, 0.012, 0.42, (ci - 1) * 0.12, -0.2, 0, 6);
      chain.rotation.z = (ci - 1) * 0.28;
      chain.castShadow = false;
    }
    const bagMat = bx < 0
      ? phys({ color: 0x1d1f23, roughness: 0.62, bumpMap: vinylTex, bumpScale: 0.6, clearcoat: 0.3 })
      : phys({ color: 0xd95f14, roughness: 0.62, bumpMap: vinylTex, bumpScale: 0.6, clearcoat: 0.3 });
    cyl(pivot, bagMat, 0.27, 0.3, 1.35, 0, -1.1, 0, 24);
    const band = cyl(pivot, M.white, 0.285, 0.29, 0.16, 0, -0.72, 0, 24);
    band.castShadow = false;
    bags.push(pivot);
  }
  contact(bagFrame, 0, 0, 3.4, 1.4, 0.44, 0.032);
  gymBag(world, -6.2, -8.7, -0.4, 0x3a2c22);

  /* ---------- Reception ---------- */
  const desk = group(world, 12.5, 0, 8.8, Math.PI);
  rbox(desk, wood, 3.4, 1.12, 0.85, 0.05, 0, 0.56, 0);
  for (let i = 0; i < 9; i++) { // slatted front detail
    box(desk, M.darkSteel, 0.05, 0.95, 0.03, -1.4 + i * 0.35, 0.56, 0.44).castShadow = false;
  }
  box(desk, M.orange, 3.0, 0.14, 0.05, 0, 0.98, 0.45);
  rbox(desk, M.blackMetal, 3.6, 0.07, 1.0, 0.03, 0, 1.16, 0);
  box(desk, M.blackMetal, 0.62, 0.4, 0.04, -0.8, 1.52, -0.1);
  box(desk, M.screen, 0.55, 0.33, 0.02, -0.8, 1.52, -0.07).castShadow = false;
  box(desk, M.darkSteel, 0.08, 0.3, 0.08, -0.8, 1.28, -0.1);
  box(desk, M.blackMetal, 0.45, 0.03, 0.16, -0.8, 1.21, 0.18).castShadow = false; // keyboard
  bottle(desk, 0.9, 1.2, 0.15, 0xe86a17);
  contact(desk, 0, 0, 4.3, 1.9, 0.46);
  rbox(world, M.pad, 0.52, 0.08, 0.5, 0.035, 12.5, 0.55, 7.6);
  rbox(world, M.pad, 0.52, 0.65, 0.08, 0.035, 12.5, 0.95, 7.38);
  cyl(world, M.chrome, 0.035, 0.035, 0.5, 12.5, 0.28, 7.6, 10);
  for (let i = 0; i < 5; i++) {
    const spoke = box(world, M.darkSteel, 0.3, 0.04, 0.06, 12.5 + Math.cos(i * 1.257) * 0.16, 0.07, 7.6 + Math.sin(i * 1.257) * 0.16);
    spoke.rotation.y = -i * 1.257;
  }
  contact(world, 12.5, 7.6, 1.0, 1.0, 0.42);
  const cubbies = group(world, 17.55, 0, 8.2, -Math.PI / 2);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 5; c++) {
      box(cubbies, wood, 0.62, 0.62, 0.4, -1.4 + c * 0.7, 0.45 + r * 0.7, 0);
      box(cubbies, M.rubber, 0.5, 0.5, 0.05, -1.4 + c * 0.7, 0.45 + r * 0.7, 0.19);
    }
  }
  gymBag(cubbies, -0.7, 0.55, 0.2, 0x24303a);
  const totem = group(world, 9.6, 0, 10.2, -0.5);
  rbox(totem, M.blackMetal, 0.85, 2.3, 0.14, 0.04, 0, 1.15, 0);
  const totemSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.78, 0.2),
    new THREE.MeshBasicMaterial({ map: signTex, transparent: true })
  );
  totemSign.position.set(0, 1.95, 0.08);
  totem.add(totemSign);
  box(totem, M.orangeGlow, 0.85, 0.05, 0.15, 0, 0.35, 0).castShadow = false;
  contact(totem, 0, 0, 1.4, 0.9, 0.44);
  cyl(world, M.darkSteel, 0.3, 0.24, 0.55, 15.9, 0.28, 10.4, 14);
  for (let i = 0; i < 7; i++) { // plant fronds
    const frond = new THREE.Mesh(
      cached("frond", () => new THREE.ConeGeometry(0.16, 1.05, 7)), M.green
    );
    const a = (i / 7) * Math.PI * 2;
    frond.position.set(15.9 + Math.cos(a) * 0.2, 1.05, 10.4 + Math.sin(a) * 0.2);
    frond.rotation.set(Math.sin(a) * 0.55, 0, Math.cos(a) * 0.55);
    frond.castShadow = true;
    world.add(frond);
  }
  contact(world, 15.9, 10.4, 1.1, 1.1, 0.42);
  const extinguisher = cyl(world, M.red, 0.09, 0.09, 0.5, 16.9, 0.25, 4.4, 14);
  extinguisher.castShadow = true;
  cyl(world, M.blackMetal, 0.025, 0.025, 0.12, 16.9, 0.55, 4.4, 8);

  // Stretch corner (front-left): mats, foam rollers, blocks
  for (let i = 0; i < 3; i++) {
    rbox(world, i === 1 ? M.orange : std({ color: 0x3d6a80, roughness: 0.9, bumpMap: vinylTex, bumpScale: 0.4 }),
      0.65, 0.04, 1.85, 0.02, -14.5 + i * 1.15, 0.02, 8.6);
  }
  for (const [rx, rz, rc] of [[-11.9, 7.9, 0x2c3138], [-11.9, 8.35, 0xe86a17]] as const) {
    const roller = cyl(world, std({ color: rc, roughness: 0.85, bumpMap: powderTex, bumpScale: 0.5 }), 0.075, 0.075, 0.45, rx, 0.075, rz, 18);
    roller.rotation.z = Math.PI / 2;
  }
  rbox(world, wood, 0.24, 0.15, 0.15, 0.02, -12.3, 0.075, 9.3, 0.4);
  bottle(world, -13.9, 0, 9.7);

  /* ---------- dust motes in the window light (desktop) ---------- */
  let dust: any = null;
  let dustBase: Float32Array | null = null;
  if (!weak) {
    const N = 320;
    dustBase = new Float32Array(N * 3);
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      dustBase[i * 3] = 3 + Math.random() * 14.5;
      dustBase[i * 3 + 1] = 0.3 + Math.random() * 4.6;
      dustBase[i * 3 + 2] = -11 + Math.random() * 22;
    }
    pos.set(dustBase);
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
      map: dustTex, size: 0.045, transparent: true, opacity: 0.5,
      depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe9c9,
      sizeAttenuation: true,
    }));
    dust.renderOrder = 5;
    scene.add(dust);
  }

  /* ---------- lights ---------- */
  scene.add(new THREE.HemisphereLight(0xfff6e8, 0x8a7a66, 0.55));
  const sun = new THREE.DirectionalLight(0xffe3ba, 2.9);
  sun.position.set(22, 16, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(weak ? 1024 : 2048, weak ? 1024 : 2048);
  sun.shadow.camera.left = -24;
  sun.shadow.camera.right = 24;
  sun.shadow.camera.top = 20;
  sun.shadow.camera.bottom = -20;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 65;
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xfff1de, 0.4);
  fill.position.set(-8, 10, 18);
  scene.add(fill);
  const platformSpot = new THREE.SpotLight(0xffd9ae, weak ? 40 : 65, 20, 0.72, 0.9, 2);
  platformSpot.position.set(0, 5.7, 0);
  platformSpot.target.position.set(0, 0, 0);
  scene.add(platformSpot, platformSpot.target);
  const strengthLight = new THREE.PointLight(0xffe2c0, 20, 18, 2);
  strengthLight.position.set(-13, 4.4, -2);
  scene.add(strengthLight);
  const receptionLight = new THREE.PointLight(0xffe8cc, 14, 14, 2);
  receptionLight.position.set(12.5, 4.2, 8.8);
  scene.add(receptionLight);

  /* ---------- scroll-driven camera path ---------- */
  const posCurve = new THREE.CatmullRomCurve3(
    SHOTS.map((s) => new THREE.Vector3(...s.pos)), false, "centripetal"
  );
  const targetCurve = new THREE.CatmullRomCurve3(
    SHOTS.map((s) => new THREE.Vector3(...s.target)), false, "centripetal"
  );

  /** Map scroll progress to curve parameter, easing into each shot so
   *  the camera dwells on a scene, then glides to the next. */
  function curveU(p: number) {
    const n = SHOTS.length - 1;
    if (p <= SHOTS[0].at) return 0;
    if (p >= SHOTS[n].at) return 1;
    for (let i = 0; i < n; i++) {
      if (p <= SHOTS[i + 1].at) {
        const local = (p - SHOTS[i].at) / (SHOTS[i + 1].at - SHOTS[i].at);
        const eased = local * local * local * (local * (local * 6 - 15) + 10); // smootherstep
        return (i + eased) / n;
      }
    }
    return 1;
  }

  function resize() {
    const w = mount.clientWidth || 1;
    const h = mount.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.9 ? 66 : 52;
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(mount);

  let elapsed = 0;
  const tmpPos = new THREE.Vector3();
  const tmpTarget = new THREE.Vector3();

  return {
    frame(progress: number, dt: number) {
      elapsed += dt;
      const u = curveU(Math.min(1, Math.max(0, progress)));
      posCurve.getPoint(u, tmpPos);
      targetCurve.getPoint(u, tmpTarget);
      // Gentle handheld breathing so held shots still feel alive
      tmpPos.y += Math.sin(elapsed * 0.55) * 0.035;
      tmpPos.x += Math.sin(elapsed * 0.4) * 0.03;
      camera.position.copy(tmpPos);
      camera.lookAt(tmpTarget);

      platform.rotation.y += dt * 0.16;
      fans.forEach((f) => { f.rotation.y += dt * 4.2; });
      bags.forEach((b, i) => { b.rotation.z = Math.sin(elapsed * 1.1 + i * 1.7) * 0.05; });
      beltTex.offset.y = (elapsed * 0.55) % 1;
      flywheels.forEach((w) => { w.rotation.x += dt * 2.4; });

      const secs = karachiSecs + elapsed;
      secHand.rotation.z = -((secs % 60) / 60) * Math.PI * 2;
      minHand.rotation.z = -(((secs / 60) % 60) / 60) * Math.PI * 2;
      hourHand.rotation.z = -(((secs / 3600) % 12) / 12) * Math.PI * 2;

      if (dust && dustBase) {
        const pos = dust.geometry.attributes.position.array as Float32Array;
        for (let i = 0; i < pos.length; i += 3) {
          pos[i] = dustBase[i] + Math.sin(elapsed * 0.22 + i) * 0.35;
          pos[i + 1] = 0.3 + ((dustBase[i + 1] - elapsed * 0.05) % 4.6 + 4.6) % 4.6;
          pos[i + 2] = dustBase[i + 2] + Math.cos(elapsed * 0.17 + i * 0.7) * 0.3;
        }
        dust.geometry.attributes.position.needsUpdate = true;
      }

      renderer.render(scene, camera);
    },
    dispose() {
      ro.disconnect();
      scene.traverse((obj: any) => {
        obj.geometry?.dispose?.();
        const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
        mats.forEach((m: any) => {
          m.map?.dispose?.();
          m.emissiveMap?.dispose?.();
          m.roughnessMap?.dispose?.();
          m.bumpMap?.dispose?.();
          m.dispose?.();
        });
      });
      scene.environment?.dispose?.();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
