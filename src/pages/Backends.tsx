import { motion } from 'framer-motion';
import {
  Server,
  Plus,
  Wifi,
  WifiOff,
  AlertCircle,
  MoreHorizontal,
  Monitor,
  Container,
  Cloud,
  Globe,
  RefreshCw,
  CheckCircle2,
  Shield,
} from 'lucide-react';
import { backends as mockBackends } from '../data/mockData';
import { Backend } from '../types';
import GlassCard from '../components/GlassCard';

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } }
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } }
};

function getTypeIcon(type: string) {
  switch (type) {
    case 'local': return Monitor;
    case 'docker': return Container;
    case 'vm': return Globe;
    case 'cloud': return Cloud;
    default: return Server;
  }
}

export default function Backends() {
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
            animate={{ rotate: [0, 360] }}
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
          >
            <Shield className="w-7 h-7 text-cyan-400 drop-shadow-[0_0_10px_rgba(34,211,238,0.6)]" />
          </motion.div>
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-white via-cyan-200 to-blue-400 bg-clip-text text-transparent">
              Infrastructure
            </h1>
            <p className="text-white/40 text-sm mt-1">Agent server connections and compute nodes</p>
          </div>
        </div>
        <motion.button 
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 rounded-xl text-sm font-medium text-white shadow-[0_0_30px_rgba(34,211,238,0.3)] transition-all"
        >
          <Plus className="w-4 h-4" />
          Add Node
        </motion.button>
      </motion.div>

      {/* Info Banner */}
      <motion.div variants={item} className="mb-6">
        <GlassCard hover={false} className="p-5 border-l-2 border-l-indigo-500/50">
          <p className="text-xs text-indigo-300/80 flex items-center gap-2">
            <Shield className="w-4 h-4 text-indigo-400 shrink-0" />
            Deploy agents across multiple backends simultaneously. Switch between local, remote, and cloud infrastructure seamlessly.
          </p>
        </GlassCard>
      </motion.div>

      {/* Backend Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {mockBackends.map((backend) => (
          <BackendCard key={backend.id} backend={backend} />
        ))}
      </div>
    </motion.div>
  );
}

function BackendCard({ backend }: { backend: Backend }) {
  const TypeIcon = getTypeIcon(backend.type);

  return (
    <motion.div
      variants={item}
      whileHover={{ y: -4, transition: { duration: 0.3 } }}
    >
      <GlassCard glow={backend.status === 'connected'} className="p-6">
        <div className="flex items-start justify-between mb-5">
          <div className="flex items-center gap-3">
            <motion.div
              animate={backend.status === 'connected' ? { 
                scale: [1, 1.05, 1]
              } : {}}
              transition={{ duration: 2, repeat: Infinity }}
              className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                backend.status === 'connected' ? 'bg-emerald-500/10 border border-emerald-500/20' :
                backend.status === 'error' ? 'bg-red-500/10 border border-red-500/20' :
                'bg-white/[0.03] border border-white/[0.06]'
              }`}
            >
              <TypeIcon className={`w-6 h-6 ${
                backend.status === 'connected' ? 'text-emerald-400' :
                backend.status === 'error' ? 'text-red-400' :
                'text-white/40'
              }`} />
            </motion.div>
            <div>
              <h3 className="text-sm font-semibold text-white">{backend.name}</h3>
              <p className="text-[10px] text-white/30 font-mono mt-0.5">{backend.url}</p>
            </div>
          </div>
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            className="w-8 h-8 rounded-xl hover:bg-white/[0.04] flex items-center justify-center transition-all border border-transparent hover:border-white/[0.06]"
          >
            <MoreHorizontal className="w-4 h-4 text-white/30" />
          </motion.button>
        </div>

        {/* Status */}
        <div className="flex items-center gap-3 mb-4">
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-medium border ${
            backend.status === 'connected' ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' :
            backend.status === 'error' ? 'text-red-400 bg-red-500/10 border-red-500/20' :
            'text-white/40 bg-white/[0.03] border-white/[0.06]'
          }`}>
            {backend.status === 'connected' ? <Wifi className="w-3 h-3" /> :
             backend.status === 'error' ? <AlertCircle className="w-3 h-3" /> :
             <WifiOff className="w-3 h-3" />}
            {backend.status}
          </div>
          <div className="text-[10px] text-white/30">
            {backend.agents} agent{backend.agents !== 1 ? 's' : ''}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-white/[0.04]">
          <div className="flex items-center gap-1.5 text-[10px] text-white/30">
            <RefreshCw className="w-3 h-3" />
            <span>Health: {backend.lastHealthCheck}</span>
          </div>
          {backend.status === 'connected' && (
            <motion.div 
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="flex items-center gap-1 text-[10px] text-emerald-400"
            >
              <CheckCircle2 className="w-3 h-3" />
              <span>Healthy</span>
            </motion.div>
          )}
        </div>
      </GlassCard>
    </motion.div>
  );
}
