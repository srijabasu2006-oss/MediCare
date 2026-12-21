'use client';

import { motion, MotionConfig } from 'motion/react';

/**
 * Simple, fluid moving background powered by `motion/react` (Motion).
 * Uses GPU-composited transforms on soft radial gradient fields over a subtle dot matrix.
 */
export default function LivingBackground({ motionPaused, theme }) {
  const isDark = theme === 'dark';

  const orbOne = isDark
    ? 'radial-gradient(circle, rgba(56, 178, 154, 0.34) 0%, transparent 70%)'
    : 'radial-gradient(circle, rgba(72, 169, 149, 0.42) 0%, transparent 70%)';

  const orbTwo = isDark
    ? 'radial-gradient(circle, rgba(45, 140, 150, 0.24) 0%, transparent 70%)'
    : 'radial-gradient(circle, rgba(86, 176, 164, 0.36) 0%, transparent 70%)';

  const orbThree = isDark
    ? 'radial-gradient(circle, rgba(28, 112, 122, 0.22) 0%, transparent 70%)'
    : 'radial-gradient(circle, rgba(72, 156, 158, 0.32) 0%, transparent 70%)';

  return (
    <MotionConfig reducedMotion={motionPaused ? 'always' : 'user'}>
      <div className="ambient-root" aria-hidden="true">
        {/* Subtle architectural dot grid */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: isDark
              ? 'radial-gradient(rgba(238, 234, 225, 0.08) 1px, transparent 1px)'
              : 'radial-gradient(rgba(15, 76, 69, 0.09) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />

        {/* Fluid Moving Orb 1 */}
        <motion.div
          animate={
            motionPaused
              ? { x: 0, y: 0, scale: 1 }
              : {
                  x: ['0%', '22%', '-12%', '0%'],
                  y: ['0%', '-18%', '14%', '0%'],
                  scale: [1, 1.18, 0.94, 1],
                }
          }
          transition={{
            duration: 18,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          style={{
            position: 'absolute',
            top: '-10%',
            left: '6%',
            width: '48vw',
            height: '48vw',
            maxWidth: '680px',
            maxHeight: '680px',
            borderRadius: '9999px',
            background: orbOne,
            filter: 'blur(72px)',
            willChange: 'transform',
          }}
        />

        {/* Fluid Moving Orb 2 */}
        <motion.div
          animate={
            motionPaused
              ? { x: 0, y: 0, scale: 1 }
              : {
                  x: ['0%', '-24%', '16%', '0%'],
                  y: ['0%', '22%', '-14%', '0%'],
                  scale: [1, 0.9, 1.16, 1],
                }
          }
          transition={{
            duration: 22,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          style={{
            position: 'absolute',
            top: '22%',
            right: '-6%',
            width: '44vw',
            height: '44vw',
            maxWidth: '620px',
            maxHeight: '620px',
            borderRadius: '9999px',
            background: orbTwo,
            filter: 'blur(80px)',
            willChange: 'transform',
          }}
        />

        {/* Fluid Moving Orb 3 */}
        <motion.div
          animate={
            motionPaused
              ? { x: 0, y: 0, scale: 1 }
              : {
                  x: ['0%', '18%', '-20%', '0%'],
                  y: ['0%', '-20%', '10%', '0%'],
                  scale: [1, 1.12, 0.95, 1],
                }
          }
          transition={{
            duration: 25,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          style={{
            position: 'absolute',
            bottom: '-14%',
            left: '28%',
            width: '46vw',
            height: '46vw',
            maxWidth: '640px',
            maxHeight: '640px',
            borderRadius: '9999px',
            background: orbThree,
            filter: 'blur(76px)',
            willChange: 'transform',
          }}
        />
      </div>
    </MotionConfig>
  );
}
