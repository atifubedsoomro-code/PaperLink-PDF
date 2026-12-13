import React, { useEffect, useRef, useState } from 'react';

interface StartingLoaderProps {
  soundEnabled?: boolean;
  onComplete?: () => void;
}

const SESSION_KEY = 'paperlink_intro_seen_v1';
const WORD_CHARS = [...'Paperlink'];
const GLITCH_FONTS = [
  "'Plus Jakarta Sans', sans-serif",
  "'Playfair Display', serif",
  "'Orbitron', 'Plus Jakarta Sans', sans-serif",
  "'Syne', 'Plus Jakarta Sans', sans-serif",
  "'Space Grotesk', 'Plus Jakarta Sans', sans-serif",
];
const GLITCH_COLORS = ['#ffffff', '#60a5fa', '#38bdf8', '#bae6fd', '#818cf8'];
const GLITCH_GLYPHS = ['/', '#', '0', '1', '_', '*'];

function playCyberpunkIntroSound(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    // Avoid blocking or noisily failing if browser autoplay policy holds AudioContext suspended
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (ctx.state !== 'running') {
      void ctx.close().catch(() => {});
      return;
    }

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.08, now);
    master.connect(ctx.destination);

    // 1. Deep cyberpunk synth sweep
    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = 'sawtooth';
    bass.frequency.setValueAtTime(72, now);
    bass.frequency.exponentialRampToValueAtTime(164, now + 0.55);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(360, now);
    filter.frequency.exponentialRampToValueAtTime(1900, now + 0.5);

    bassGain.gain.setValueAtTime(0.001, now);
    bassGain.gain.linearRampToValueAtTime(0.42, now + 0.1);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    bass.connect(filter);
    filter.connect(bassGain);
    bassGain.connect(master);
    bass.start(now);
    bass.stop(now + 0.64);

    // 2. Crisp digital glitch ticks during font cycling
    [
      { t: 0.08, f: 980, d: 0.035 },
      { t: 0.21, f: 1440, d: 0.03 },
      { t: 0.34, f: 740, d: 0.04 },
      { t: 0.48, f: 1620, d: 0.032 },
    ].forEach(({ t, f, d }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, now + t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.65, now + t + d);
      g.gain.setValueAtTime(0.001, now + t);
      g.gain.linearRampToValueAtTime(0.22, now + t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, now + t + d);
      osc.connect(g);
      g.connect(master);
      osc.start(now + t);
      osc.stop(now + t + d + 0.01);
    });

    // 3. Final clean PaperLink lock chime
    [523.25, 783.99].forEach((freq, idx) => {
      const ch = ctx.createOscillator();
      const cg = ctx.createGain();
      const start = now + 0.62 + idx * 0.045;
      ch.type = 'triangle';
      ch.frequency.setValueAtTime(freq, start);
      cg.gain.setValueAtTime(0.001, start);
      cg.gain.linearRampToValueAtTime(0.28, start + 0.02);
      cg.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      ch.connect(cg);
      cg.connect(master);
      ch.start(start);
      ch.stop(start + 0.36);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1250);
  } catch {
    // Silent fallback when Web Audio is unavailable
  }
}

export const StartingLoader: React.FC<StartingLoaderProps> = ({
  soundEnabled = true,
  onComplete,
}) => {
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [visible, setVisible] = useState<boolean>(() => {
    try {
      return !window.sessionStorage.getItem(SESSION_KEY);
    } catch {
      return true;
    }
  });
  const [done, setDone] = useState(false);
  const [locked, setLocked] = useState(false);
  const [percent, setPercent] = useState(0);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!visible) {
      onCompleteRef.current?.();
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (soundEnabled && !reducedMotion) {
      playCyberpunkIntroSound();
    }

    const duration = reducedMotion ? 220 : 900;
    const t0 = performance.now();
    let hideTimer = 0;

    const iv = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / duration);
      setPercent(Math.round(p * 100));
      setTick((prev) => prev + 1);
      if (p > 0.72) setLocked(true);

      if (p >= 1) {
        window.clearInterval(iv);
        setLocked(true);
        setDone(true);
        try {
          window.sessionStorage.setItem(SESSION_KEY, '1');
        } catch {
          // ignore
        }
        onCompleteRef.current?.();
        hideTimer = window.setTimeout(() => {
          setVisible(false);
        }, reducedMotion ? 80 : 860);
      }
    }, 75);

    return () => {
      window.clearInterval(iv);
      if (hideTimer) window.clearTimeout(hideTimer);
    };
  }, [visible, soundEnabled]);

  if (!visible) return null;

  const progressFraction = percent / 100;

  return (
    <div
      id="pl-load"
      className={done ? 'pl-done' : ''}
      role="status"
      aria-label="Loading PaperLink Studio"
    >
      <div className={`pl-word ${locked ? 'pl-lock' : ''}`}>
        {WORD_CHARS.map((char, idx) => {
          const isSettled = locked || progressFraction > 0.42 + idx * 0.055;
          const fontFamily = isSettled
            ? GLITCH_FONTS[0]
            : GLITCH_FONTS[(tick + idx) % GLITCH_FONTS.length];
          const color = isSettled
            ? idx < 5
              ? '#ffffff'
              : '#60a5fa'
            : GLITCH_COLORS[(tick + idx) % GLITCH_COLORS.length];
          const displayChar =
            !isSettled && tick % 4 === 1 && idx % 3 === tick % 3
              ? GLITCH_GLYPHS[(tick + idx) % GLITCH_GLYPHS.length]
              : char;

          return (
            <span
              key={idx}
              style={
                {
                  '--i': idx,
                  fontFamily,
                  fontWeight: 800,
                  color,
                } as React.CSSProperties
              }
            >
              {displayChar}
            </span>
          );
        })}
      </div>

      <div className="pl-track" aria-hidden="true">
        <i style={{ width: `${percent}%` }} />
      </div>

      <div className="pl-load-meta">
        <span>{locked ? 'SYSTEM READY' : 'CYBERLINK // BOOT'}</span>
        <b>{percent}%</b>
      </div>
    </div>
  );
};
