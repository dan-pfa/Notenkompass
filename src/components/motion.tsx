import { useEffect, useRef } from 'react';

function reducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function hiddenTab(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden';
}

// Keine Animation, wenn der Tab nicht sichtbar ist oder Bewegung reduziert wurde.
// So bleibt nie ein halber Zwischenwert stehen.
function skipAnimation(): boolean {
  return reducedMotion() || hiddenTab() || typeof requestAnimationFrame !== 'function';
}

// Ein gemeinsamer Frame-Takt für alle Zählwerte. Die Zahlen schreiben direkt in
// das DOM, ohne React pro Bild neu zu rendern.
const numberListeners = new Set<(now: number) => void>();
let numberFrame = 0;

function runNumberFrame(now: number) {
  numberFrame = 0;
  for (const listener of [...numberListeners]) listener(now);
  if (numberListeners.size > 0) scheduleNumberFrame();
}

function scheduleNumberFrame() {
  if (numberFrame !== 0) return;
  numberFrame = requestAnimationFrame(runNumberFrame);
}

function subscribeNumber(listener: (now: number) => void) {
  numberListeners.add(listener);
  scheduleNumberFrame();
  return () => {
    numberListeners.delete(listener);
  };
}

/** Zählt eine Zahl sichtbar hoch oder weich auf den neuen Wert. */
export function AnimatedNumber({
  value,
  format,
  duration = 850,
  from = 0,
}: {
  value: number | null;
  format: (value: number) => string;
  duration?: number;
  /** Gültiger Startwert, z. B. 6 für Noten statt 0. */
  from?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const formatRef = useRef(format);
  formatRef.current = format;
  const displayRef = useRef<number | null>(
    value === null ? null : skipAnimation() ? value : from,
  );

  useEffect(() => {
    const element = ref.current;
    if (value === null) {
      displayRef.current = null;
      return;
    }
    const write = (next: number) => {
      displayRef.current = next;
      if (element) element.textContent = formatRef.current(next);
    };
    if (skipAnimation()) {
      write(value);
      return;
    }
    const startValue = displayRef.current ?? from;
    if (Math.abs(startValue - value) < 0.0001) {
      write(value);
      return;
    }
    const start = performance.now();
    let stop: (() => void) | null = null;
    const finish = () => {
      write(value);
      stop?.();
    };
    const onVisibility = () => {
      if (hiddenTab()) finish();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const unsubscribe = subscribeNumber((now) => {
      const progress = Math.min(1, (now - start) / duration);
      if (progress >= 1) {
        finish();
        return;
      }
      const eased = 1 - Math.pow(1 - progress, 4);
      write(startValue + (value - startValue) * eased);
    });
    stop = () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisibility);
      stop = null;
    };
    return () => {
      if (stop) stop();
      else unsubscribe();
    };
  }, [value, duration, from]);

  if (value === null) return null;
  return (
    <span ref={ref} className="num-anim">
      {format(displayRef.current ?? value)}
    </span>
  );
}

const CONFETTI_COLORS = [
  '#cbf36a',
  '#5eead4',
  '#fbbf24',
  '#fb7185',
  '#a78bfa',
  '#60a5fa',
  '#f472b6',
  '#fde047',
];

const STAR_POINTS = [
  [0.5, 0],
  [0.61, 0.35],
  [0.98, 0.35],
  [0.68, 0.57],
  [0.79, 0.91],
  [0.5, 0.7],
  [0.21, 0.91],
  [0.32, 0.57],
  [0.02, 0.35],
  [0.39, 0.35],
];

type Piece = {
  dx: number;
  dy: number;
  rot: number;
  delay: number;
  dur: number;
  color: string;
  size: number;
  round: boolean;
  star: boolean;
  ribbon: boolean;
  sway: number;
  phase: number;
};

/** Kurzer Konfetti-Ausbruch nach dem Speichern einer Note, gezeichnet auf einem Canvas. */
export function CelebrationBurst({ trigger }: { trigger: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    cancelAnimationFrame(frameRef.current);
    const context = canvas.getContext('2d');
    if (!context) return;
    const clearCanvas = () => {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
    };
    if (trigger <= 0 || skipAnimation()) {
      clearCanvas();
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    context.setTransform(dpr, 0, 0, dpr, 0, 0);

    const accent =
      getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() ||
      '#cbf36a';
    const centerX = width / 2;
    const centerY = height * 0.44;
    const count = 150;

    const pieces: Piece[] = Array.from({ length: count }, (_, index) => {
      const angle = (Math.PI * 2 * index) / count + ((index % 7) - 3) * 0.05;
      const distance = 190 + ((index * 67) % 430);
      return {
        dx: Math.cos(angle) * distance,
        dy: Math.sin(angle) * distance - 90,
        rot: ((index * 97) % 1400) - 700,
        delay: (index % 5) * 60 + (index % 11) * 16,
        dur: 1050 + (index % 9) * 120,
        color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
        size: 7 + (index % 6) * 3,
        round: index % 4 === 0,
        star: index % 5 === 0,
        ribbon: index % 3 === 0 && index % 4 !== 0,
        sway: 18 + (index % 5) * 10,
        phase: index * 0.7,
      };
    });

    const start = performance.now();
    const total = 3200;
    let finished = false;
    const onVisibility = () => {
      if (!hiddenTab() || finished) return;
      finished = true;
      cancelAnimationFrame(frameRef.current);
      document.removeEventListener('visibilitychange', onVisibility);
      clearCanvas();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const drawStar = (size: number) => {
      context.beginPath();
      STAR_POINTS.forEach(([x, y], pointIndex) => {
        const px = (x - 0.5) * size;
        const py = (y - 0.5) * size;
        if (pointIndex === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      });
      context.closePath();
      context.fill();
    };

    const draw = (now: number) => {
      const elapsed = now - start;
      context.clearRect(0, 0, width, height);

      // Fünf Ringe, die sich nach außen öffnen.
      const ringColors = [accent, '#5eead4', '#a78bfa', '#fde047', '#fb7185'];
      for (let ring = 0; ring < ringColors.length; ring += 1) {
        const progress = (elapsed - ring * 110) / 1000;
        if (progress <= 0 || progress >= 1) continue;
        const eased = 1 - Math.pow(1 - progress, 4);
        context.globalAlpha = Math.max(0, 1 - eased) * 0.95;
        context.strokeStyle = ringColors[ring];
        context.lineWidth = 4.2 - ring * 0.5;
        context.beginPath();
        context.arc(centerX, centerY, 74 * (0.25 + 4.2 * eased), 0, Math.PI * 2);
        context.stroke();
      }
      // Heller Blitz im Zentrum.
      if (elapsed < 520) {
        const flash = elapsed / 520;
        const flashRadius = 70 + 280 * flash;
        const gradient = context.createRadialGradient(
          centerX,
          centerY,
          0,
          centerX,
          centerY,
          flashRadius,
        );
        gradient.addColorStop(0, `rgba(255, 255, 255, ${(1 - flash) * 0.9})`);
        gradient.addColorStop(0.4, `rgba(203, 243, 106, ${(1 - flash) * 0.5})`);
        gradient.addColorStop(1, 'rgba(203, 243, 106, 0)');
        context.fillStyle = gradient;
        context.beginPath();
        context.arc(centerX, centerY, flashRadius, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;

      let alive = false;
      for (const piece of pieces) {
        const local = elapsed - piece.delay;
        if (local < 0) {
          alive = true;
          continue;
        }
        const progress = Math.min(1, local / piece.dur);
        if (progress >= 1) continue;
        alive = true;
        const eased = 1 - Math.pow(1 - progress, 3);
        const alpha =
          progress < 0.08
            ? progress / 0.08
            : progress < 0.55
              ? 1
              : (1 - progress) / 0.45;
        const scale = piece.size * (0.2 + 0.8 * eased);

        context.save();
        context.globalAlpha = Math.max(0, alpha);
        context.translate(
          centerX + piece.dx * eased + Math.sin(progress * 11 + piece.phase) * piece.sway * progress,
          centerY +
            piece.dy * eased +
            210 * progress * progress +
            Math.cos(progress * 9 + piece.phase) * piece.sway * 0.6 * progress,
        );
        context.rotate(
          (piece.rot * progress * Math.PI) / 180 + Math.sin(progress * 11 + piece.phase) * 0.9 * progress,
        );
        context.fillStyle = piece.color;
        if (piece.ribbon) {
          context.fillRect(-scale * 1.5, -scale * 0.28, scale * 3, scale * 0.56);
        } else if (piece.star) {
          drawStar(scale * 1.7);
        } else if (piece.round) {
          context.beginPath();
          context.arc(0, 0, scale * 0.675, 0, Math.PI * 2);
          context.fill();
        } else {
          context.fillRect(-scale * 0.675, -scale * 0.5, scale * 1.35, scale);
        }
        context.restore();
      }

      if (elapsed < total && alive) {
        frameRef.current = requestAnimationFrame(draw);
      } else {
        finished = true;
        document.removeEventListener('visibilitychange', onVisibility);
        clearCanvas();
      }
    };

    frameRef.current = requestAnimationFrame(draw);
    return () => {
      finished = true;
      cancelAnimationFrame(frameRef.current);
      document.removeEventListener('visibilitychange', onVisibility);
      clearCanvas();
    };
  }, [trigger]);

  return <canvas ref={canvasRef} className="celebration-burst" aria-hidden="true" />;
}

/** Karten, die sich unter dem Zeiger neigen, und Schaltflächen, die magnetisch folgen. */
const TILT_SELECTOR = [
  '.subject-card',
  '.tool-card',
  '.theme-tile',
  '.hero-card',
  '.abi-hero-card',
  '.abi-mini',
  '.rail-card',
  '.settings-card',
  '.abi-card',
  '.abi-checks-card',
  '.table-card',
].join(', ');
const MAGNET_SELECTOR = '.btn, .icon-btn';
const TILT_MAX_X = 11;
const TILT_MAX_Y = 15;
const MAG_MAX = 9;
const TILT_VARS = ['--tilt-x', '--tilt-y', '--tilt-nx', '--tilt-ny', '--glow-x', '--glow-y'];
const MAG_VARS = ['--mag-x', '--mag-y'];

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Neigt Karten unter dem Zeiger und zieht Schaltflächen leicht mit. Ein Bild pro Bewegung. */
export function PointerFX() {
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    let tilt: HTMLElement | null = null;
    let magnet: HTMLElement | null = null;
    let frame = 0;
    let lastX = 0;
    let lastY = 0;

    const clearTilt = () => {
      if (tilt) for (const name of TILT_VARS) tilt.style.removeProperty(name);
      tilt = null;
    };
    const clearMagnet = () => {
      if (magnet) for (const name of MAG_VARS) magnet.style.removeProperty(name);
      magnet = null;
    };
    const reset = () => {
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      clearTilt();
      clearMagnet();
    };

    const write = () => {
      frame = 0;
      if (tilt && (!tilt.isConnected || motionQuery.matches)) clearTilt();
      if (magnet && (!magnet.isConnected || motionQuery.matches)) clearMagnet();
      if (tilt) {
        // Frisches Rechteck pro Bild: Neigen und Schein stimmen auch nach dem Scrollen.
        const bounds = tilt.getBoundingClientRect();
        if (bounds.width > 0 && bounds.height > 0) {
          const px = clamp(lastX - bounds.left, 0, bounds.width);
          const py = clamp(lastY - bounds.top, 0, bounds.height);
          const nx = (px / bounds.width - 0.5) * 2;
          const ny = (py / bounds.height - 0.5) * 2;
          tilt.style.setProperty('--tilt-x', `${(-ny * TILT_MAX_X).toFixed(2)}deg`);
          tilt.style.setProperty('--tilt-y', `${(nx * TILT_MAX_Y).toFixed(2)}deg`);
          tilt.style.setProperty('--tilt-nx', nx.toFixed(3));
          tilt.style.setProperty('--tilt-ny', ny.toFixed(3));
          tilt.style.setProperty('--glow-x', `${px.toFixed(0)}px`);
          tilt.style.setProperty('--glow-y', `${py.toFixed(0)}px`);
        }
      }
      if (magnet) {
        const bounds = magnet.getBoundingClientRect();
        if (bounds.width > 0 && bounds.height > 0) {
          const nx = clamp((lastX - bounds.left - bounds.width / 2) / (bounds.width / 2), -1, 1);
          const ny = clamp((lastY - bounds.top - bounds.height / 2) / (bounds.height / 2), -1, 1);
          magnet.style.setProperty('--mag-x', `${(nx * MAG_MAX).toFixed(2)}px`);
          magnet.style.setProperty('--mag-y', `${(ny * MAG_MAX).toFixed(2)}px`);
        }
      }
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(write);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || motionQuery.matches) {
        reset();
        return;
      }
      const element = event.target instanceof Element ? event.target : null;
      const nextTilt = element ? element.closest<HTMLElement>(TILT_SELECTOR) : null;
      const nextMagnet = element ? element.closest<HTMLElement>(MAGNET_SELECTOR) : null;
      if (nextTilt !== tilt) {
        clearTilt();
        tilt = nextTilt;
      }
      if (nextMagnet !== magnet) {
        clearMagnet();
        magnet = nextMagnet;
      }
      if (!tilt && !magnet) return;
      lastX = event.clientX;
      lastY = event.clientY;
      schedule();
    };

    const onViewportChange = () => {
      if (tilt || magnet) schedule();
    };
    const onMotionChange = () => {
      if (motionQuery.matches) reset();
    };
    const onLeave = () => reset();

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onViewportChange, { passive: true, capture: true });
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('blur', onLeave);
    document.documentElement.addEventListener('pointerleave', onLeave);
    motionQuery.addEventListener('change', onMotionChange);
    return () => {
      reset();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', onViewportChange, { capture: true });
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('blur', onLeave);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      motionQuery.removeEventListener('change', onMotionChange);
    };
  }, []);

  return null;
}

/** Ripple und Ring am Zeiger für Schaltflächen, Chips, Kacheln und Navigation. */
const CLICK_SELECTOR = [
  '.btn',
  '.icon-btn',
  '.link-btn',
  '.filter-chip',
  '.course-chip',
  '.point-btn',
  '.choice-chip',
  '.template-tile',
  '.icon-option',
  '.theme-tile',
  '.color-dot',
  '.hy-switcher button',
  '.hy-tabs button',
  '.segmented button',
  '.weight-stepper button',
  '.nav-item',
  '.subject-add',
].join(', ');

export function ClickFX() {
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    const spawn = (host: HTMLElement, x: number, y: number) => {
      for (const child of Array.from(host.children)) {
        if (
          child.classList.contains('click-ripple') ||
          child.classList.contains('click-ring') ||
          child.classList.contains('click-spark')
        ) {
          child.remove();
        }
      }
      const left = `${x.toFixed(0)}px`;
      const top = `${y.toFixed(0)}px`;
      const add = (className: string, properties?: Record<string, string>) => {
        const node = document.createElement('span');
        node.className = className;
        node.setAttribute('aria-hidden', 'true');
        node.style.setProperty('--fx-x', left);
        node.style.setProperty('--fx-y', top);
        if (properties) {
          for (const [name, value] of Object.entries(properties)) node.style.setProperty(name, value);
        }
        node.addEventListener('animationend', () => node.remove(), { once: true });
        host.appendChild(node);
      };
      add('click-ripple');
      add('click-ring');
      add('click-ring click-ring--wide');
      for (let index = 0; index < 8; index += 1) {
        const angle = (Math.PI * 2 * index) / 8 + 0.35;
        const distance = 46 + (index % 2) * 22;
        add('click-spark', {
          '--sx': `${Math.round(Math.cos(angle) * distance)}px`,
          '--sy': `${Math.round(Math.sin(angle) * distance)}px`,
        });
      }
    };

    const onDown = (event: PointerEvent) => {
      if (event.button > 0 || motionQuery.matches) return;
      const target =
        event.target instanceof Element ? event.target.closest<HTMLElement>(CLICK_SELECTOR) : null;
      if (!target) return;
      if (target.matches(':disabled, [aria-disabled="true"]')) return;
      const bounds = target.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) return;
      target.classList.add('fx-host');
      spawn(target, event.clientX - bounds.left, event.clientY - bounds.top);
    };

    // Tastaturbedienung (Enter/Leertaste) erzeugt einen Klick ohne Mausposition.
    const onClick = (event: MouseEvent) => {
      if (event.detail !== 0 || motionQuery.matches) return;
      const target =
        event.target instanceof Element ? event.target.closest<HTMLElement>(CLICK_SELECTOR) : null;
      if (!target) return;
      if (target.matches(':disabled, [aria-disabled="true"]')) return;
      const bounds = target.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) return;
      target.classList.add('fx-host');
      spawn(target, bounds.width / 2, bounds.height / 2);
    };

    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('click', onClick);
    };
  }, []);

  return null;
}

/** Dünne leuchtende Fortschrittslinie am oberen Rand beim Scrollen. */
export function ScrollProgress() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = ref.current;
    if (!bar) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (reducedMotion()) return;
      const root = document.documentElement;
      const max = root.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = `scaleX(${progress.toFixed(4)})`;
    };
    const onScroll = () => {
      if (reducedMotion()) return;
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return <div ref={ref} className="scroll-progress" aria-hidden="true" />;
}
