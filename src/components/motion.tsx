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
    const count = 42;

    const pieces: Piece[] = Array.from({ length: count }, (_, index) => {
      const angle = (Math.PI * 2 * index) / count + ((index % 5) - 2) * 0.06;
      const distance = 130 + ((index * 47) % 190);
      return {
        dx: Math.cos(angle) * distance,
        dy: Math.sin(angle) * distance - 50,
        rot: ((index * 83) % 900) - 450,
        delay: (index % 9) * 14,
        dur: 880 + (index % 8) * 85,
        color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
        size: 6 + (index % 5) * 2.2,
        round: index % 4 === 0,
        star: index % 7 === 0,
      };
    });

    const start = performance.now();
    const total = 2100;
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

      // Zwei Ringe, die sich nach außen öffnen.
      for (let ring = 0; ring < 2; ring += 1) {
        const progress = (elapsed - ring * 130) / 950;
        if (progress <= 0 || progress >= 1) continue;
        const eased = 1 - Math.pow(1 - progress, 4);
        context.globalAlpha = Math.max(0, 1 - eased) * 0.9;
        context.strokeStyle = ring === 0 ? accent : '#5eead4';
        context.lineWidth = 3;
        context.beginPath();
        context.arc(centerX, centerY, 65 * (0.25 + 3.35 * eased), 0, Math.PI * 2);
        context.stroke();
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
          centerX + piece.dx * eased,
          centerY + piece.dy * eased + 190 * progress * progress,
        );
        context.rotate((piece.rot * progress * Math.PI) / 180);
        context.fillStyle = piece.color;
        if (piece.star) {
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
