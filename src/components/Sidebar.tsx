import { useState } from 'react';
import {useCore,busy} from '../aster/core';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  MessageSquare,
  Zap,
  Server,
  Settings,
  ChevronLeft,
  ChevronRight,
  Flame,
  Hexagon,
  Sparkles,
  Home, Bot, Folder,
} from 'lucide-react';

interface SidebarProps {
  currentPage: string;
  onNavigate: (page: string) => void;
}

const navItems = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'agents', label: 'Agent Builder', icon: Bot },
  { id: 'library', label: 'Library', icon: Folder },
  { id: 'dashboard', label: 'Command Center', icon: LayoutDashboard },
  { id: 'conversations', label: 'Neural Chat', icon: MessageSquare },
  { id: 'automations', label: 'AI Flows', icon: Zap },
  { id: 'backends', label: 'Infrastructure', icon: Server },
  { id: 'settings', label: 'Configuration', icon: Settings },
];

export default function Sidebar({ currentPage, onNavigate }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(()=>window.innerWidth<750);
  const {engine,data,user}=useCore();

  return (
    <motion.aside
      animate={{ width: collapsed ? 76 : 280 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="relative flex flex-col h-full shrink-0 overflow-hidden"
      style={{
        background: 'linear-gradient(180deg, rgba(15,15,25,0.95) 0%, rgba(10,10,20,0.98) 100%)',
        backdropFilter: 'blur(20px)',
        borderRight: '1px solid rgba(99,102,241,0.1)',
      }}
    >
      {/* Ambient glow */}
      <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-indigo-500/5 to-transparent pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-full h-32 bg-gradient-to-t from-purple-500/5 to-transparent pointer-events-none" />

      {/* Logo */}
      <div className="relative flex items-center gap-3 px-5 h-20 border-b border-white/[0.04]">
        <div className="relative flex items-center justify-center w-10 h-10 shrink-0">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-0"
          >
            <Hexagon className="w-10 h-10 text-indigo-500/30 fill-indigo-500/10" />
          </motion.div>
          <motion.div
            animate={{ 
              scale: [1, 1.2, 1],
              opacity: [0.8, 1, 0.8]
            }}
            transition={{ duration: 3, repeat: Infinity }}
          >
            <Flame className="w-5 h-5 text-orange-400 drop-shadow-[0_0_8px_rgba(251,146,60,0.6)]" />
          </motion.div>
          <Sparkles className="absolute -top-1 -right-1 w-3 h-3 text-indigo-400 animate-pulse" />
        </div>
        <AnimatePresence>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col"
            >
              <span className="text-sm font-bold bg-gradient-to-r from-white via-indigo-200 to-indigo-400 bg-clip-text text-transparent tracking-tight">
                AsterForge
              </span>
              <span className="text-[10px] text-indigo-400/60 font-medium tracking-wider uppercase">
                Intelligence Factory
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-6 px-3 space-y-1.5 overflow-y-auto">
        {navItems.map((item, index) => {
          const isActive = currentPage === item.id;
          return (
            <motion.button
              key={item.id}
              aria-label={item.label}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1, duration: 0.4 }}
              disabled={!user&&item.id!=='home'}
              onClick={() => onNavigate(item.id)}
              className={`
                relative w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium
                transition-all duration-300 group overflow-hidden
                ${isActive
                  ? 'text-white'
                  : 'text-white/40 hover:text-white/70'
                }
              `}
            >
              {/* Active background glow */}
              {isActive && (
                <motion.div
                  layoutId="activeGlow"
                  className="absolute inset-0 rounded-xl"
                  style={{
                    background: 'linear-gradient(135deg, rgba(99,102,241,0.15) 0%, rgba(139,92,246,0.1) 100%)',
                    border: '1px solid rgba(99,102,241,0.2)',
                    boxShadow: '0 0 20px rgba(99,102,241,0.1), inset 0 0 20px rgba(99,102,241,0.05)',
                  }}
                  transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                />
              )}
              
              {/* Hover background */}
              <div className="absolute inset-0 rounded-xl bg-white/[0.03] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              
              {/* Active indicator line */}
              {isActive && (
                <motion.div
                  layoutId="activeIndicator"
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-r-full"
                  style={{
                    background: 'linear-gradient(180deg, #6366f1, #8b5cf6)',
                    boxShadow: '0 0 10px rgba(99,102,241,0.5)',
                  }}
                  transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                />
              )}
              
              <item.icon className={`w-[18px] h-[18px] shrink-0 relative z-10 transition-all duration-300 ${
                isActive ? 'text-indigo-400 drop-shadow-[0_0_6px_rgba(99,102,241,0.5)]' : ''
              }`} />
              <AnimatePresence>
                {!collapsed && (
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="relative z-10"
                  >
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          );
        })}
      </nav>

      {/* Status indicator */}
      <AnimatePresence>
        {!collapsed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mx-3 mb-3 p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/10"
          >
            <div className="flex items-center gap-2">
              <motion.div
                animate={{ scale: [1, 1.3, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
                className={"w-2 h-2 rounded-full "+(engine?.online?"bg-emerald-400":"bg-amber-400")}
              />
              <span className="text-[10px] text-emerald-400/80 font-medium">{engine?.online?'Engine online':'Engine offline'}</span>
            </div>
            <p className="text-[10px] text-white/30 mt-1">{new Set(data.runs.filter(busy).flatMap(r=>r.agents.map(a=>a.id))).size} agents in queue</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapse toggle */}
      <div className="px-3 pb-4">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-white/20 hover:text-white/50 hover:bg-white/[0.03] transition-all text-xs border border-transparent hover:border-white/[0.05]"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : (
            <>
              <ChevronLeft className="w-4 h-4" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </motion.aside>
  );
}
