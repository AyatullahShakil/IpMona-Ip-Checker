import { useEffect, useRef } from "react";

/**
 * Globe3D (pure Canvas 2D, no react-three-fiber)
 * Renders a rotating wireframe sphere with particles, halo, and a location marker.
 * Gives a 3D feel via perspective projection \u2014 lightweight, no WebGL crashes.
 */
export const Globe3D = ({ latitude, longitude, className = "" }) => {
  const ref = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      canvas.width = r.width * dpr;
      canvas.height = r.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    window.addEventListener("resize", fit);

    // Generate fibonacci sphere points
    const N = 260;
    const pts = [];
    for (let i = 0; i < N; i++) {
      const phi = Math.acos(-1 + (2 * i) / N);
      const theta = Math.sqrt(N * Math.PI) * phi;
      pts.push({
        x: Math.sin(phi) * Math.cos(theta),
        y: Math.sin(phi) * Math.sin(theta),
        z: Math.cos(phi),
      });
    }

    // Pre-compute neighbor pairs
    const edges = [];
    for (let i = 0; i < N; i++) {
      for (let j = i + 1; j < N; j++) {
        const d = Math.hypot(
          pts[i].x - pts[j].x,
          pts[i].y - pts[j].y,
          pts[i].z - pts[j].z
        );
        if (d < 0.5) edges.push([i, j]);
      }
    }

    // Marker position (lat/lon \u2192 unit sphere)
    const marker =
      typeof latitude === "number" && typeof longitude === "number"
        ? (() => {
            const phi = (90 - latitude) * (Math.PI / 180);
            const theta = (longitude + 180) * (Math.PI / 180);
            return {
              x: -Math.sin(phi) * Math.cos(theta),
              y: Math.cos(phi),
              z: Math.sin(phi) * Math.sin(theta),
            };
          })()
        : null;

    // Orbit stars (background layer)
    const stars = Array.from({ length: 80 }, () => ({
      x: (Math.random() - 0.5) * 2,
      y: (Math.random() - 0.5) * 2,
      z: (Math.random() - 0.5) * 2,
      a: Math.random() * 0.6 + 0.2,
    }));

    let t = 0;
    const loop = () => {
      t += 0.005;
      const r = canvas.getBoundingClientRect();
      const w = r.width;
      const h = r.height;
      const cx = w / 2;
      const cy = h / 2;
      const rad = Math.min(w, h) * 0.4;

      ctx.clearRect(0, 0, w, h);

      // Halo glow
      const grad = ctx.createRadialGradient(cx, cy, rad * 0.7, cx, cy, rad * 1.6);
      grad.addColorStop(0, "rgba(168, 85, 247, 0.18)");
      grad.addColorStop(0.6, "rgba(168, 85, 247, 0.05)");
      grad.addColorStop(1, "rgba(168, 85, 247, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 1.6, 0, Math.PI * 2);
      ctx.fill();

      // Rotation matrices
      const cY = Math.cos(t);
      const sY = Math.sin(t);
      const cX = Math.cos(t * 0.25);
      const sX = Math.sin(t * 0.25);
      const project = (p) => {
        const x2 = p.x * cY - p.z * sY;
        const z2 = p.x * sY + p.z * cY;
        const y3 = p.y * cX - z2 * sX;
        const z3 = p.y * sX + z2 * cX;
        const persp = 1 / (3 - z3);
        return {
          x: cx + x2 * rad * persp,
          y: cy + y3 * rad * persp,
          z: z3,
          persp,
        };
      };

      // Background stars
      for (const s of stars) {
        const p = project(s);
        const op = s.a * (p.z > 0 ? 1 : 0.3);
        ctx.fillStyle = `rgba(233, 213, 255, ${op * 0.6})`;
        ctx.fillRect(p.x, p.y, 1, 1);
      }

      // Project sphere points
      const pr = pts.map(project);

      // Draw edges (wireframe)
      for (const [i, j] of edges) {
        const a = pr[i];
        const b = pr[j];
        const op = Math.max(0, Math.min(0.4, (a.z + b.z + 2) * 0.1));
        if (op < 0.02) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        // Cyan on front, violet on back
        const isFront = a.z + b.z > 0;
        ctx.strokeStyle = isFront
          ? `rgba(34, 211, 238, ${op})`
          : `rgba(168, 85, 247, ${op * 0.7})`;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // Draw points (sort by depth)
      const sorted = [...pr].sort((a, b) => a.z - b.z);
      for (const p of sorted) {
        const op = Math.max(0.1, (p.z + 1) * 0.55);
        const sz = Math.max(0.8, p.persp * 1.8);
        ctx.beginPath();
        ctx.arc(p.x, p.y, sz, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(167, 243, 208, ${op})`;
        ctx.fill();
        if (p.z > 0.3) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, sz + 1.5, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(34, 211, 238, ${op * 0.25})`;
          ctx.fill();
        }
      }

      // Equator ring
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const p = project({ x: Math.cos(a), y: 0, z: Math.sin(a) });
        if (p.z > -0.1) {
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        } else {
          ctx.moveTo(p.x, p.y);
        }
      }
      ctx.strokeStyle = "rgba(34, 211, 238, 0.45)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Location marker
      if (marker) {
        const p = project(marker);
        if (p.z > -0.2) {
          // Ring pulse
          const pulse = (Math.sin(t * 4) + 1) * 0.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 8 + pulse * 6, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(244, 63, 94, ${0.7 - pulse * 0.5})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          // Dot
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
          ctx.fillStyle = "#f43f5e";
          ctx.shadowColor = "#f43f5e";
          ctx.shadowBlur = 12;
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      rafRef.current = requestAnimationFrame(loop);
    };
    loop();

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", fit);
    };
  }, [latitude, longitude]);

  return (
    <div className={`modern-globe-wrapper ${className}`} data-testid="modern-globe">
      <canvas ref={ref} className="w-full h-full block" />
    </div>
  );
};
