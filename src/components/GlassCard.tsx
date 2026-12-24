import { ReactNode } from 'react';
import { motion } from 'framer-motion';

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  glow?: boolean;
  hover?: boolean;
}

export default function GlassCard({ children, className = '', glow = false, hover = true }: GlassCardProps) {
  return (
    <motion.div
      whileHover={hover ? { 
        scale: 1.02, 
        y: -4,
        transition: { duration: 0.3 }
      } : undefined}
      className={`
        relative overflow-hidden rounded-2xl
        bg-white/[0.03] backdrop-blur-xl
        border border-white/[0.08]
        shadow-[0_8px_32px_rgba(0,0,0,0.3)]
        ${glow ? 'shadow-[0_0_40px_rgba(99,102,241,0.15)]' : ''}
        ${className}
      `}
    >
      {/* Gradient border overlay */}
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-indigo-500/[0.05] via-transparent to-purple-500/[0.05] pointer-events-none" />
      
      {/* Shine effect */}
      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.02] to-transparent pointer-events-none" />
      
      {/* Content */}
      <div className="relative z-10">
        {children}
      </div>
    </motion.div>
  );
}
