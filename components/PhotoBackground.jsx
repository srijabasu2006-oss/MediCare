"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from "motion/react";

/**
 * MediCare photographic background.
 * Plays a real looping video of medicines in a container (or a still photo),
 * with a slow cinematic push-in, cursor parallax, a light veil so text stays
 * readable, and a faint film grain.
 *
 * Put your files in /public/bg/:
 *   medicine.mp4   (optional, looping footage, no audio needed)
 *   medicine.jpg   (required: used as the poster and as the fallback photo)
 *
 * Props:
 *   video  path to the video (set to null for photo only)
 *   image  path to the photo
 *   veil   0..1, how much of the soft white wash sits over the media
 */
export default function PhotoBackground({
  video = "/bg/medicine.mp4",
  image = "/bg/medicine.jpg",
  veil = 0.12,
}) {
  const reduce = useReducedMotion();
  const vref = useRef(null);
  const [videoOk, setVideoOk] = useState(Boolean(video));

  // cursor parallax, eased with a spring
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 40, damping: 18 });
  const sy = useSpring(my, { stiffness: 40, damping: 18 });
  const x = useTransform(sx, [-0.5, 0.5], [18, -18]);
  const y = useTransform(sy, [-0.5, 0.5], [12, -12]);

  useEffect(() => {
    if (reduce) return;
    const onMove = (e) => {
      mx.set(e.clientX / window.innerWidth - 0.5);
      my.set(e.clientY / window.innerHeight - 0.5);
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduce, mx, my]);

  // pause the video when the tab is hidden
  useEffect(() => {
    const v = vref.current;
    if (!v) return;
    const onVis = () => (document.hidden ? v.pause() : v.play().catch(() => {}));
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [videoOk]);

  const mediaStyle = { width: "100%", height: "100%", objectFit: "cover", display: "block" };

  return (
    <div className="mc-photo" aria-hidden="true">
      {/* oversized layer so parallax and push-in never reveal edges */}
      <motion.div
        className="mc-photo-layer"
        style={{ x, y }}
        animate={reduce ? undefined : { scale: [1.12, 1.2, 1.12] }}
        transition={{ duration: 40, repeat: Infinity, ease: "easeInOut" }}
      >
        {videoOk && !reduce ? (
          <video
            ref={vref}
            src={video}
            poster={image}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            style={mediaStyle}
            onError={() => setVideoOk(false)}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" style={mediaStyle} />
        )}
      </motion.div>

      {/* soft veil keeps cards and text readable over any photo */}
      <div
        className="mc-photo-veil"
        style={{
          background: `linear-gradient(180deg, rgba(246,248,251,${veil * 0.6}) 0%, rgba(246,248,251,${veil}) 55%, rgba(246,248,251,${Math.min(1, veil + 0.25)}) 100%)`,
        }}
      />

      {/* slow light sweep, like sunlight crossing the shelf */}
      {!reduce && (
        <motion.div
          className="mc-photo-light"
          animate={{ x: ["-60%", "60%"] }}
          transition={{ duration: 18, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
        />
      )}

      <span className="mc-grain" />
    </div>
  );
}
