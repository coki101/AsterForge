import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Zap,
  Plus,
  Clock,
  Calendar,
  Webhook,
  Bell,
  Play,
  Pause,
  AlertCircle,
  MoreHorizontal,
  CheckCircle2,
  XCircle,
  Timer,
  Sparkles,
} from 'lucide-react';
import { automations as mockAutomations } from '../data/mockData';
import { Automation } from '../types';
import GlassCard from '../components/GlassCard';

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } }
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } }
};

function getTriggerIcon(trigger: string) {
  switch (trigger) {
    case 'schedule': return Calendar;
    case 'webhook': return Webhook;
    case 'event': return Bell;
    default: return Zap;
  }
}

export default function Automations() {
  const [filter, setFilter] = useState<'all' | 'active' | 'paused' | 'error'>('all');

  const filtered = filter === 'all'
    ? mockAutomations
    : mockAutomations.filter(a => a.status === filter);

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="p-8 max-w-6xl mx-auto"
    >
      {/* Header */}
      <motion.div variants={item} className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <motion.div
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ duration: 3, repeat: Infinity }}
          >
            <Zap className="w-7 h-7 text-purple-400 drop-shadow-[0_0_10px_rgba(168,85,247,0.6)]" />
          </motion.div>
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-white via-purple-200 to-indigo-400 bg-clip-text text-transparent">
              AI Flows
            </h1>
            <p className="text-white/40 text-sm mt-1">Autonomous workflows and event-driven intelligence</p>
          </div>
        </div>
        <motion.button 
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl text-sm font-medium text-white shadow-[0_0_30px_rgba(99,102,241,0.3)] transition-all"
        >
          <Plus className="w-4 h-4" />
          New Flow
        </motion.button>
      </motion.div>

      {/* Filters */}
      <motion.div variants={item} className="flex items-center gap-2 mb-6">
        {(['all', 'active', 'paused', 'error'] as const).map((f) => (
          <motion.button
            key={f}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-xl text-xs font-medium transition-all ${
              filter === f
                ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.1)]'
                : 'text-white/40 hover:text-white/60 hover:bg-white/[0.03] border border-white/[0.06]'
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </motion.button>
        ))}
      </motion.div>

      {/* Automation Cards */}
      <div className="space-y-4">
        {filtered.map((automation) => (
          <AutomationCard key={automation.id} automation={automation} />
        ))}
      </div>
    </motion.div>
  );
}

function AutomationCard({ automation }: { automation: Automation }) {
  const TriggerIcon = getTriggerIcon(automation.trigger);

  return (
    <motion.div
      variants={item}
      whileHover={{ y: -4, transition: { duration: 0.3 } }}
    >
      <GlassCard glow={automation.status === 'active'} className="p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-4">
            <motion.div
              animate={automation.status === 'active' ? { 
                scale: [1, 1.1, 1],
                rotate: [0, 5, -5, 0]
              } : {}}
              transition={{ duration: 3, repeat: Infinity }}
              className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                automation.status === 'active' ? 'bg-emerald-500/10 border border-emerald-500/20' :
                automation.status === 'error' ? 'bg-red-500/10 border border-red-500/20' :
                'bg-amber-500/10 border border-amber-500/20'
              }`}
            >
              <Zap className={`w-6 h-6 ${
                automation.status === 'active' ? 'text-emerald-400' :
                automation.status === 'error' ? 'text-red-400' :
                'text-amber-400'
              }`} />
            </motion.div>
            <div>
              <h3 className="text-sm font-semibold text-white">{automation.name}</h3>
              <p className="text-xs text-white/40 mt-1 max-w-md">{automation.description}</p>
              <div className="flex items-center gap-4 mt-3">
                <div className="flex items-center gap-1.5 text-[10px] text-white/30">
                  <TriggerIcon className="w-3 h-3" />
                  <span className="capitalize">{automation.trigger}</span>
                  {automation.schedule && (
                    <span className="ml-1 px-2 py-0.5 rounded-lg bg-white/[0.03] border border-white/[0.06] text-white/40 font-mono">
                      {automation.schedule}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-white/30">
                  <Timer className="w-3 h-3" />
                  <span>{automation.runs} runs</span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px]">
                  {automation.successRate >= 90 ? (
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <XCircle className="w-3 h-3 text-amber-400" />
                  )}
                  <span className={automation.successRate >= 90 ? 'text-emerald-400' : 'text-amber-400'}>
                    {automation.successRate}% success
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-medium border ${
              automation.status === 'active' ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' :
              automation.status === 'paused' ? 'text-amber-400 bg-amber-500/10 border-amber-500/20' :
              'text-red-400 bg-red-500/10 border-red-500/20'
            }`}>
              {automation.status === 'active' ? <Play className="w-3 h-3" /> :
               automation.status === 'paused' ? <Pause className="w-3 h-3" /> :
               <AlertCircle className="w-3 h-3" />}
              {automation.status}
            </span>
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
              className="w-8 h-8 rounded-xl hover:bg-white/[0.04] flex items-center justify-center transition-all border border-transparent hover:border-white/[0.06]"
            >
              <MoreHorizontal className="w-4 h-4 text-white/30" />
            </motion.button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center gap-4 mt-4 pt-4 border-t border-white/[0.04]">
          {automation.lastRun && (
            <div className="flex items-center gap-1.5 text-[10px] text-white/30">
              <Clock className="w-3 h-3" />
              <span>Last run: {new Date(automation.lastRun).toLocaleDateString()}</span>
            </div>
          )}
          {automation.nextRun && (
            <div className="flex items-center gap-1.5 text-[10px] text-white/30">
              <Calendar className="w-3 h-3" />
              <span>Next: {new Date(automation.nextRun).toLocaleDateString()}</span>
            </div>
          )}
          <div className="ml-auto text-[10px] text-white/30 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-indigo-400" />
            Agent: <span className="text-white/50">{automation.agent.name}</span>
          </div>
        </div>
      </GlassCard>
    </motion.div>
  );
}
