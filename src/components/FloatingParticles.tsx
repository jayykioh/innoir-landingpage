'use client';

import { motion } from 'framer-motion';

interface Particle {
  id: number;
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
}

// Pseudo-random but stable, so server and client render the same particles.
const random = (index: number, salt: number) => {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return Math.round((value - Math.floor(value)) * 1000) / 1000;
};

const particles: Particle[] = Array.from({ length: 25 }, (_, i) => ({
  id: i,
  x: random(i, 1) * 100, // vw
  y: random(i, 2) * 100 + 100, // start below viewport
  size: random(i, 3) * 8 + 4, // 4px to 12px
  duration: random(i, 4) * 10 + 10, // 10s to 20s
  delay: random(i, 5) * 5,
  opacity: random(i, 6) * 0.5 + 0.1,
}));

export default function FloatingParticles({ isVIP = false }: { isVIP?: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-[5]">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute rounded-full"
          style={{
            left: `${p.x}vw`,
            width: p.size,
            height: p.size,
            backgroundColor: isVIP ? '#FFD700' : '#ffffff',
            boxShadow: `0 0 ${p.size * 2}px ${isVIP ? 'rgba(255, 215, 0, 0.8)' : 'rgba(255, 255, 255, 0.8)'}`,
            willChange: 'transform, opacity',
          }}
          initial={{ y: '110vh', opacity: 0 }}
          animate={{
            y: '-10vh',
            opacity: [0, p.opacity, p.opacity, 0],
            x: p.x % 2 === 0 ? ['0vw', '2vw', '-1vw', '0vw'] : ['0vw', '-2vw', '1vw', '0vw']
          }}
          transition={{
            y: {
              duration: p.duration,
              repeat: Infinity,
              ease: 'linear',
              delay: p.delay,
            },
            opacity: {
              duration: p.duration,
              repeat: Infinity,
              ease: 'linear',
              delay: p.delay,
            },
            x: {
              duration: p.duration * 0.8,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: p.delay,
            }
          }}
        />
      ))}
    </div>
  );
}
