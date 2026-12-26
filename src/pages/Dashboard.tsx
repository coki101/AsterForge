import { motion } from 'framer-motion';
import {
  MessageSquare,
  Bot,
  Zap,
  TrendingUp,
  ArrowUpRight,
  Activity,
  Cpu,
  Brain,
  Sparkles,
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import {useCore,busy} from '../aster/core';
import {lazy,Suspense} from 'react';
const Scene3D=lazy(()=>import('../components/Scene3D'));
import GlassCard from '../components/GlassCard';

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

const item = {
  hidden: { opacity: 0, y: 30, scale: 0.95 },
  show: { 
    opacity: 1, 
    y: 0, 
    scale: 1,
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] }
  }
};

export default function Dashboard() {
  const {data,engine,error}=useCore();
  const activeIds=new Set(data.runs.filter(busy).flatMap(r=>r.agents.map(a=>a.id)));
  const agents=data.agents.map(a=>({...a,status:activeIds.has(a.id)?'active':'idle',lastActive:activeIds.has(a.id)?'Queued or running':'Idle'}));
  const conversations=data.runs.map(r=>({id:r.id,title:r.goal,status:r.status,agent:r.agents[0]}));
  const automations=data.flows.map(f=>({...f,status:f.paused?'paused':'active',runs:data.runs.filter(r=>r.flow===f.id).length,successRate:(()=>{const finished=data.runs.filter(r=>r.flow===f.id&&!busy(r));return finished.length?Math.round(finished.filter(r=>r.status==='completed').length/finished.length*100):0})()}));
  const finished=data.runs.filter(r=>!busy(r));
  const modelCounts=new Map<string,number>();
  for(const r of finished)if(r.status==='completed')for(const a of r.agents)modelCounts.set(a.model,(modelCounts.get(a.model)??0)+1);
  const total=[...modelCounts.values()].reduce((a,b)=>a+b,0);
  const dashboardStats={totalConversations:data.runs.length,activeAgents:activeIds.size,automationsRun:data.runs.filter(r=>r.flow).length,successRate:finished.length?Math.round(finished.filter(r=>r.status==='completed').length/finished.length*100):null,
    conversationsHistory:Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);const date=d.toISOString().slice(0,10);return {date,count:data.runs.filter(r=>new Date(r.created).toISOString().slice(0,10)===date).length}}),
    agentUsage:[...modelCounts].map(([name,value],i)=>({name,value:Math.round(value/total*100),color:['#6366f1','#d97706','#10b981','#3b82f6'][i%4]}))
  };

  const stats = [
    { label: 'Neural Conversations', value: dashboardStats.totalConversations, icon: Brain, change: 'Recorded', color: 'from-indigo-500 to-purple-600', glow: 'rgba(99,102,241,0.3)' },
    { label: 'Active Agents', value: dashboardStats.activeAgents, icon: Bot, change: 'Current', color: 'from-emerald-500 to-cyan-600', glow: 'rgba(52,211,153,0.3)' },
    { label: 'AI Automations', value: dashboardStats.automationsRun, icon: Zap, change: 'Recorded', color: 'from-amber-500 to-orange-600', glow: 'rgba(251,146,60,0.3)' },
    { label: 'Success Rate', value: dashboardStats.successRate===null?'—':`${dashboardStats.successRate}%`, icon: TrendingUp, change: 'Finished', color: 'from-rose-500 to-pink-600', glow: 'rgba(244,63,94,0.3)' },
  ];

  const activeAgents = agents.filter(a => a.status === 'active');
  const recentConversations = conversations.slice(0, 3);
  const activeAutomations = automations.filter(a => a.status === 'active');

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="relative p-4 md:p-8 max-w-7xl mx-auto"
    >
      {/* 3D Background Scene */}
      <div className="absolute inset-0 -z-10 opacity-30">
        <Suspense fallback={null}><Scene3D /></Suspense>
      </div>

      {/* Header */}
      <motion.div variants={item} className="mb-10 relative">
        <div className="flex items-center gap-3 mb-2">
          <motion.div
            animate={{ rotate: [0, 360] }}
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
          >
            <Sparkles className="w-6 h-6 text-indigo-400 drop-shadow-[0_0_10px_rgba(99,102,241,0.6)]" />
          </motion.div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-white via-indigo-200 to-purple-400 bg-clip-text text-transparent">
            Command Center
          </h1>
        </div>
        <p className="text-white/40 text-sm mt-2 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-indigo-400" />
          <span>{engine?.online?'Local engine connected':'Local engine offline'} · private workspace</span>
        </p>
      </motion.div>

      {/* Stats Grid */}
      {error&&<p role="alert" className="text-rose-300 mb-4">{error}</p>}
      <motion.div variants={item} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            whileHover={{ 
              y: -8, 
              scale: 1.03,
              transition: { duration: 0.3 }
            }}
            className="relative group"
          >
            <GlassCard glow className="p-6">
              <div className="flex items-start justify-between relative z-10">
                <div>
                  <p className="text-xs text-white/50 font-medium uppercase tracking-wider">{stat.label}</p>
                  <motion.p 
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.2 + i * 0.1, duration: 0.5 }}
                    className="text-3xl font-bold text-white mt-3"
                  >
                    {stat.value}
                  </motion.p>
                  <div className="flex items-center gap-1 mt-3">
                    <ArrowUpRight className="w-3 h-3 text-emerald-400" />
                    <span className="text-xs text-emerald-400 font-semibold">{stat.change}</span>
                    <span className="text-xs text-white/30 ml-1">· local</span>
                  </div>
                </div>
                <motion.div 
                  whileHover={{ scale: 1.1, rotate: 5 }}
                  className={`w-12 h-12 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center shadow-lg`}
                  style={{ boxShadow: `0 0 30px ${stat.glow}` }}
                >
                  <stat.icon className="w-6 h-6 text-white" />
                </motion.div>
              </div>
            </GlassCard>
          </motion.div>
        ))}
      </motion.div>

      {/* Charts Row */}
      <motion.div variants={item} className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-10">
        {/* Activity Chart */}
        <GlassCard className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-indigo-400" />
                Neural Activity
              </h3>
              <p className="text-xs text-white/40 mt-1">Conversation patterns over time</p>
            </div>
            <motion.div
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.6)]"
            />
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={dashboardStats.conversationsHistory}>
              <defs>
                <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
              <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgba(15,15,25,0.95)',
                  border: '1px solid rgba(99,102,241,0.2)',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: '#fff',
                  backdropFilter: 'blur(10px)',
                  boxShadow: '0 0 20px rgba(99,102,241,0.1)',
                }}
              />
              <Area type="monotone" dataKey="count" stroke="#6366f1" strokeWidth={2} fill="url(#colorCount)" />
            </AreaChart>
          </ResponsiveContainer>
        </GlassCard>

        {/* Agent Usage Pie */}
        <GlassCard className="p-6">
          <h3 className="text-sm font-semibold text-white mb-1 flex items-center gap-2">
            <Bot className="w-4 h-4 text-indigo-400" />
            Agent Distribution
          </h3>
          <p className="text-xs text-white/40 mb-4">AI model usage breakdown</p>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie
                data={dashboardStats.agentUsage}
                cx="50%"
                cy="50%"
                innerRadius={45}
                outerRadius={70}
                dataKey="value"
                strokeWidth={0}
              >
                {dashboardStats.agentUsage.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-2 mt-2">
            {dashboardStats.agentUsage.map((agent) => (
              <motion.div 
                key={agent.name} 
                whileHover={{ x: 4 }}
                className="flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full shadow-lg" style={{ backgroundColor: agent.color, boxShadow: `0 0 8px ${agent.color}` }} />
                  <span className="text-white/60">{agent.name}</span>
                </div>
                <span className="text-white/40 font-semibold">{agent.value}%</span>
              </motion.div>
            ))}
          </div>
        </GlassCard>
      </motion.div>

      {/* Bottom Row */}
      <motion.div variants={item} className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Active Agents */}
        <GlassCard className="p-6">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <Bot className="w-4 h-4 text-emerald-400" />
            Active Agents
          </h3>
          <div className="space-y-3">
            {activeAgents.map((agent, i) => (
              <motion.div
                key={agent.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1 }}
                whileHover={{ x: 4 }}
                className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/[0.04] hover:border-indigo-500/20 transition-all"
              >
                <div className="relative">
                  <motion.div
                    animate={{ scale: [1, 1.1, 1] }}
                    transition={{ duration: 2, repeat: Infinity, delay: i * 0.3 }}
                    className="w-9 h-9 rounded-lg bg-indigo-500/20 flex items-center justify-center"
                  >
                    <Bot className="w-4 h-4 text-indigo-400" />
                  </motion.div>
                  <motion.div
                    animate={{ scale: [1, 1.3, 1] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                    className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-[#0f0f14] shadow-[0_0_8px_rgba(52,211,153,0.6)]"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-white truncate">{agent.name}</p>
                  <p className="text-[10px] text-white/30">{agent.lastActive}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </GlassCard>

        {/* Recent Conversations */}
        <GlassCard className="p-6">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-amber-400" />
            Recent Neural Chats
          </h3>
          <div className="space-y-3">
            {recentConversations.map((conv, i) => (
              <motion.div
                key={conv.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1 }}
                whileHover={{ x: 4 }}
                className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/[0.04] hover:border-indigo-500/20 transition-all"
              >
                <div className="w-9 h-9 rounded-lg bg-amber-500/20 flex items-center justify-center">
                  <MessageSquare className="w-4 h-4 text-amber-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-white truncate">{conv.title}</p>
                  <p className="text-[10px] text-white/30">{conv.agent.name}</p>
                </div>
                <span className={`text-[10px] px-2 py-1 rounded-full font-medium ${
                  ['queued','running'].includes(conv.status) ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                  conv.status === 'completed' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' :
                  'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                }`}>
                  {conv.status}
                </span>
              </motion.div>
            ))}
          </div>
        </GlassCard>

        {/* Active Automations */}
        <GlassCard className="p-6">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <Zap className="w-4 h-4 text-purple-400" />
            AI Automations
          </h3>
          <div className="space-y-3">
            {activeAutomations.map((auto, i) => (
              <motion.div
                key={auto.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1 }}
                whileHover={{ x: 4 }}
                className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/[0.04] hover:border-indigo-500/20 transition-all"
              >
                <motion.div
                  animate={{ rotate: [0, 10, -10, 0] }}
                  transition={{ duration: 2, repeat: Infinity, delay: i * 0.5 }}
                  className="w-9 h-9 rounded-lg bg-emerald-500/20 flex items-center justify-center"
                >
                  <Zap className="w-4 h-4 text-emerald-400" />
                </motion.div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-white truncate">{auto.name}</p>
                  <p className="text-[10px] text-white/30">{auto.runs} runs · {auto.successRate}% success</p>
                </div>
              </motion.div>
            ))}
          </div>
        </GlassCard>
      </motion.div>
    </motion.div>
  );
}
