import { motion, useMotionValue, useTransform, useSpring, useMotionValueEvent } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";

const PATH_D = "M -120 220 C 200 120, 360 460, 600 360 S 980 180, 1320 300";

const DURATION = 6.5;
const HOLD_IN = 0.5;

const easeInOut = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const IntroAnimation = ({ onComplete }) => {
  const [exiting, setExiting] = useState(false);
  const progress = useMotionValue(0);
  const smoothProgress = useSpring(progress, { stiffness: 60, damping: 24, mass: 0.8 });

  const [pathEl, setPathEl] = useState(null);
  const pathLength = useMemo(() => (pathEl ? pathEl.getTotalLength() : 0), [pathEl]);

  const x = useTransform(smoothProgress, (p) => {
    if (!pathEl || !pathLength) return -150;
    return pathEl.getPointAtLength(p * pathLength).x;
  });
  const y = useTransform(smoothProgress, (p) => {
    if (!pathEl || !pathLength) return 220;
    const pt = pathEl.getPointAtLength(p * pathLength).y;
    return pt + Math.sin(p * Math.PI * 10) * 1.4;
  });
  const rotate = useTransform(smoothProgress, (p) => {
    if (!pathEl || !pathLength) return 0;
    const a = pathEl.getPointAtLength(Math.max(0, p * pathLength - 1));
    const b = pathEl.getPointAtLength(Math.min(pathLength, p * pathLength + 1));
    return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  });
  const wheelRotate = useTransform(smoothProgress, (p) => p * 1800);

  const [wipeX, setWipeX] = useState(-220);
  useMotionValueEvent(smoothProgress, "change", (p) => {
    if (!pathEl || !pathLength) return;
    const pt = pathEl.getPointAtLength(p * pathLength);
    setWipeX(pt.x);
  });

  const overlayOpacity = useTransform(smoothProgress, [0, 0.9, 1], [1, 1, 0]);

  const finishedRef = useRef(false);
  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setExiting(true);
    setTimeout(onComplete, 700);
  };

  useEffect(() => {
    if (!pathLength) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now) => {
      const elapsed = (now - start) / 1000;
      const t = Math.max(0, Math.min(1, (elapsed - HOLD_IN) / DURATION));
      progress.set(easeInOut(t));
      if (elapsed < DURATION + HOLD_IN) raf = requestAnimationFrame(tick);
      else finish();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pathLength]);

  const springEase = [0.16, 1, 0.3, 1];
  const WIPE_FEATHER = 220;
  const VIEWBOX_WIDTH = 1200;
  const clampedWipeX = Math.max(0, Math.min(VIEWBOX_WIDTH, wipeX));
  const revealedWidth = Math.max(0, clampedWipeX - WIPE_FEATHER);
  const featherX = Math.max(0, clampedWipeX - WIPE_FEATHER);
  const featherWidth = Math.min(WIPE_FEATHER, clampedWipeX);

  return (
    <motion.div
      className="fixed inset-0 z-[9999] overflow-hidden"
      initial={{ opacity: 1 }}
      animate={{ opacity: exiting ? 0 : 1 }}
      transition={{ duration: 0.7, ease: springEase }}
    >
      <motion.svg
        viewBox="0 0 1200 600"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full"
        style={{ opacity: overlayOpacity }}
      >
        <defs>
          <linearGradient id="wipe-edge" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="black" />
            <stop offset="55%" stopColor="black" />
            <stop offset="78%" stopColor="#888" />
            <stop offset="100%" stopColor="white" />
          </linearGradient>

          <mask id="reveal-mask">
            <rect width="1200" height="600" fill="white" />
            <rect x="0" y="0" width={revealedWidth} height="600" fill="black" />
            <rect
              x={featherX}
              y="0"
              width={featherWidth}
              height="600"
              fill="url(#wipe-edge)"
            />
          </mask>

          <linearGradient id="road-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#f5c14b" />
            <stop offset="50%" stopColor="#e1a730" />
            <stop offset="100%" stopColor="#c98718" />
          </linearGradient>
        </defs>

        <g mask="url(#reveal-mask)">
          <rect width="1200" height="600" fill="#172243" />
          <path ref={setPathEl} d={PATH_D} fill="none" stroke="none" />
          <path
            d={PATH_D}
            fill="none"
            stroke="#000"
            strokeOpacity="0.25"
            strokeWidth="78"
            strokeLinecap="round"
            transform="translate(0,8)"
          />
          <path
            d={PATH_D}
            fill="none"
            stroke="url(#road-grad)"
            strokeWidth="72"
            strokeLinecap="round"
          />
        </g>
      </motion.svg>

      {/* Branding */}
      <motion.div
        className="absolute top-7 right-8 text-white font-medium tracking-wide text-xl select-none"
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 1.0, ease: springEase }}
        style={{ opacity: exiting ? 0 : undefined }}
      >
        Cyro<span className="text-[#e1a730]">Trace</span>
      </motion.div>

      {/* Skip button */}
      <motion.button
        onClick={finish}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6, duration: 0.8 }}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        className="absolute top-7 left-8 text-xs uppercase tracking-[0.25em] text-white/70 hover:text-white border border-white/20 hover:border-white/40 px-4 py-2 rounded-full backdrop-blur-sm transition-colors"
      >
        Skip intro
      </motion.button>

      {/* Truck */}
      <svg
        viewBox="0 0 1200 600"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ opacity: exiting ? 0 : 1, transition: "opacity 0.5s" }}
      >
        <motion.g style={{ x, y, rotate }}>
          <g transform="translate(-55,-26)">
            <Truck wheelRotate={wheelRotate} />
          </g>
        </motion.g>
      </svg>
    </motion.div>
  );
};

const Truck = ({ wheelRotate }) => {
  return (
    <g>
      <ellipse cx="55" cy="54" rx="52" ry="5" fill="#000" opacity="0.35" />

      <rect x="0" y="10" width="68" height="38" rx="3" fill="#f7f9fc" stroke="#c8d2e0" strokeWidth="1" />
      <rect x="0" y="10" width="68" height="6" fill="#e6ecf3" />
      <line x1="6" y1="22" x2="60" y2="22" stroke="#d6dee8" strokeWidth="0.8" />
      <line x1="6" y1="28" x2="60" y2="28" stroke="#d6dee8" strokeWidth="0.8" />
      <g transform="translate(34,30)">
        <rect x="-3" y="-9" width="6" height="18" rx="1" fill="#dc2626" />
        <rect x="-9" y="-3" width="18" height="6" rx="1" fill="#dc2626" />
      </g>
      <line x1="2" y1="14" x2="2" y2="46" stroke="#b8c3d1" strokeWidth="0.8" />

      <path d="M68 18 L88 18 L100 30 L100 48 L68 48 Z" fill="#1e5fbf" stroke="#103e87" strokeWidth="1" />
      <path d="M68 18 L88 18 L92 22 L68 22 Z" fill="#2a72d8" />
      <path d="M72 22 L86 22 L96 31 L72 31 Z" fill="#bfe1ff" stroke="#0f3a7a" strokeWidth="0.6" />
      <line x1="84" y1="22" x2="91" y2="31" stroke="#0f3a7a" strokeWidth="0.5" />
      <rect x="74" y="36" width="6" height="1.5" fill="#0f3a7a" />
      <rect x="98" y="40" width="3" height="4" rx="0.5" fill="#fff7c2" />
      <rect x="68" y="47" width="32" height="2" fill="#0f3a7a" />

      <Wheel cx={18} cy={50} rotate={wheelRotate} />
      <Wheel cx={50} cy={50} rotate={wheelRotate} />
      <Wheel cx={88} cy={50} rotate={wheelRotate} />
    </g>
  );
};

const Wheel = ({ cx, cy, rotate }) => (
  <g>
    <circle cx={cx} cy={cy} r="6" fill="#15171c" />
    <motion.g style={{ rotate, originX: `${cx}px`, originY: `${cy}px` }}>
      <circle cx={cx} cy={cy} r="2.5" fill="#5b6270" />
      <line x1={cx - 5} y1={cy} x2={cx + 5} y2={cy} stroke="#3a4150" strokeWidth="0.8" />
      <line x1={cx} y1={cy - 5} x2={cx} y2={cy + 5} stroke="#3a4150" strokeWidth="0.8" />
    </motion.g>
  </g>
);

export default IntroAnimation;