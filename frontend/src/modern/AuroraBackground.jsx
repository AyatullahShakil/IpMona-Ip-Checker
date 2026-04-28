import { useEffect, useRef } from "react";

/**
 * AuroraBackground — animated aurora blobs + drifting particle layer.
 * Fixed-position, sits behind all content when modern mode is active.
 */
export const AuroraBackground = () => {
  const canvasRef = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let w = window.innerWidth;
    let h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const N = 90;
    const particles = Array.from({ length: N }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      r: Math.random() * 1.5 + 0.4,
      hue: Math.random() * 360,
      alpha: Math.random() * 0.6 + 0.2,
    }));

    let t = 0;
    const loop = () => {
      t += 0.005;
      ctx.clearRect(0, 0, w, h);

      // Link particles (constellation lines)
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
      }

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 130) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            const op = (1 - d / 130) * 0.12;
            ctx.strokeStyle = `hsla(${(a.hue + t * 30) % 360}, 90%, 70%, ${op})`;
            ctx.lineWidth = 0.6;
            ctx.stroke();
          }
        }
      }

      // Draw particles
      for (const p of particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        const hue = (p.hue + t * 50) % 360;
        ctx.fillStyle = `hsla(${hue}, 90%, 75%, ${p.alpha})`;
        ctx.shadowColor = `hsla(${hue}, 90%, 75%, 0.8)`;
        ctx.shadowBlur = 8;
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      rafRef.current = requestAnimationFrame(loop);
    };
    loop();

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="modern-aurora-root fixed inset-0 pointer-events-none overflow-hidden"
      style={{ zIndex: 0 }}
    >
      {/* Deep space base */}
      <div className="absolute inset-0 modern-aurora-base" />
      {/* Floating aurora blobs */}
      <div className="absolute modern-aurora-blob modern-aurora-blob--violet" />
      <div className="absolute modern-aurora-blob modern-aurora-blob--cyan" />
      <div className="absolute modern-aurora-blob modern-aurora-blob--rose" />
      <div className="absolute modern-aurora-blob modern-aurora-blob--emerald" />
      {/* Grid haze */}
      <div className="absolute inset-0 modern-aurora-grid" />
      {/* Drifting particles */}
      <canvas ref={canvasRef} className="absolute inset-0" />
      {/* Top vignette */}
      <div className="absolute inset-0 modern-aurora-vignette" />
    </div>
  );
};
