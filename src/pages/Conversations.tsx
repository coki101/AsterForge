import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  Plus,
  Search,
  Bot,
  Send,
  Terminal,
  FileEdit,
  FilePlus,
  Globe,
  Brain,
  ChevronRight,
  X,
  Sparkles,
  Cpu,
} from 'lucide-react';
import { conversations as mockConversations } from '../data/mockData';
import { Conversation, Message } from '../types';
import GlassCard from '../components/GlassCard';

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } }
};

const item = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3 } }
};

function getActionIcon(type: string) {
  switch (type) {
    case 'run_command': return Terminal;
    case 'edit_file': return FileEdit;
    case 'create_file': return FilePlus;
    case 'browse': return Globe;
    case 'think': return Brain;
    default: return Terminal;
  }
}

function getActionColor(status: string) {
  switch (status) {
    case 'completed': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
    case 'running': return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
    case 'failed': return 'text-red-400 bg-red-500/10 border-red-500/20';
    default: return 'text-white/40 bg-white/[0.04] border-white/[0.06]';
  }
}

export default function Conversations() {
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [inputMessage, setInputMessage] = useState('');

  const filteredConversations = mockConversations.filter(c =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="flex h-full"
    >
      {/* Conversation List */}
      <div className="w-96 border-r border-white/[0.04] flex flex-col" style={{ background: 'rgba(10,10,18,0.8)', backdropFilter: 'blur(20px)' }}>
        {/* Header */}
        <div className="p-5 border-b border-white/[0.04]">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-indigo-400" />
              <h2 className="text-lg font-bold bg-gradient-to-r from-white to-indigo-200 bg-clip-text text-transparent">
                Neural Chat
              </h2>
            </div>
            <motion.button 
              whileHover={{ scale: 1.1, rotate: 90 }}
              whileTap={{ scale: 0.95 }}
              className="w-9 h-9 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 flex items-center justify-center transition-all"
            >
              <Plus className="w-4 h-4 text-indigo-400" />
            </motion.button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
            <input
              type="text"
              placeholder="Search neural conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 bg-white/[0.03] border border-white/[0.06] rounded-xl text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-indigo-500/30 transition-all"
            />
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filteredConversations.map((conv, i) => (
            <motion.button
              key={conv.id}
              variants={item}
              onClick={() => setSelectedConversation(conv)}
              whileHover={{ x: 4 }}
              className={`w-full text-left p-4 rounded-xl transition-all group ${
                selectedConversation?.id === conv.id
                  ? 'bg-indigo-500/10 border border-indigo-500/20 shadow-[0_0_20px_rgba(99,102,241,0.1)]'
                  : 'hover:bg-white/[0.02] border border-transparent hover:border-white/[0.06]'
              }`}
            >
              <div className="flex items-start gap-3">
                <motion.div
                  animate={{ rotate: [0, 5, -5, 0] }}
                  transition={{ duration: 4, repeat: Infinity, delay: i * 0.5 }}
                  className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/10 flex items-center justify-center shrink-0"
                >
                  <Bot className="w-5 h-5 text-indigo-400" />
                </motion.div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-white truncate">{conv.title}</p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-[10px] text-white/30 flex items-center gap-1">
                      <Cpu className="w-2.5 h-2.5" />
                      {conv.agent.name}
                    </span>
                    <span className="text-[10px] text-white/20">·</span>
                    <span className="text-[10px] text-white/30">{conv.messages.length} msgs</span>
                  </div>
                </div>
                <span className={`text-[10px] px-2 py-1 rounded-lg font-medium border ${
                  conv.status === 'active' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                  conv.status === 'completed' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                  'bg-amber-500/10 text-amber-400 border-amber-500/20'
                }`}>
                  {conv.status}
                </span>
              </div>
            </motion.button>
          ))}
        </div>
      </div>

      {/* Chat View */}
      <div className="flex-1 flex flex-col">
        <AnimatePresence mode="wait">
          {selectedConversation ? (
            <motion.div
              key={selectedConversation.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex flex-col h-full"
            >
              {/* Chat Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.04]" style={{ background: 'rgba(10,10,18,0.6)', backdropFilter: 'blur(20px)' }}>
                <div className="flex items-center gap-3">
                  <motion.div
                    animate={{ scale: [1, 1.05, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/20 flex items-center justify-center"
                  >
                    <Bot className="w-5 h-5 text-indigo-400" />
                  </motion.div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{selectedConversation.title}</h3>
                    <div className="flex items-center gap-2 text-[10px] text-white/30">
                      <Sparkles className="w-2.5 h-2.5 text-indigo-400" />
                      <span>{selectedConversation.agent.name}</span>
                      <span>·</span>
                      <span>{selectedConversation.agent.model}</span>
                      <span>·</span>
                      <span className="font-mono">{selectedConversation.workspace}</span>
                    </div>
                  </div>
                </div>
                <motion.button
                  whileHover={{ scale: 1.1, rotate: 90 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setSelectedConversation(null)}
                  className="w-8 h-8 rounded-xl hover:bg-white/[0.04] flex items-center justify-center transition-all border border-transparent hover:border-white/[0.06]"
                >
                  <X className="w-4 h-4 text-white/40" />
                </motion.button>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {selectedConversation.messages.map((msg, i) => (
                  <MessageBubble key={msg.id} message={msg} index={i} />
                ))}
              </div>

              {/* Input */}
              <div className="px-6 py-4 border-t border-white/[0.04]" style={{ background: 'rgba(10,10,18,0.6)', backdropFilter: 'blur(20px)' }}>
                <GlassCard hover={false} className="flex items-center gap-3 px-5 py-4">
                  <input
                    type="text"
                    placeholder="Transmit message to neural agent..."
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    className="flex-1 bg-transparent text-sm text-white placeholder:text-white/30 focus:outline-none"
                  />
                  <motion.button 
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.95 }}
                    className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-[0_0_20px_rgba(99,102,241,0.3)]"
                  >
                    <Send className="w-4 h-4 text-white" />
                  </motion.button>
                </GlassCard>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex items-center justify-center"
            >
              <div className="text-center">
                <motion.div
                  animate={{ scale: [1, 1.1, 1], rotate: [0, 5, -5, 0] }}
                  transition={{ duration: 4, repeat: Infinity }}
                  className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 flex items-center justify-center mx-auto mb-5 shadow-[0_0_40px_rgba(99,102,241,0.1)]"
                >
                  <MessageSquare className="w-9 h-9 text-indigo-400/50" />
                </motion.div>
                <p className="text-sm text-white/40">Select a neural conversation</p>
                <p className="text-xs text-white/20 mt-1">or initiate a new connection with the + button</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function MessageBubble({ message, index }: { message: Message; index: number }) {
  const isUser = message.role === 'user';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1, duration: 0.4 }}
      className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
    >
      <motion.div 
        whileHover={{ scale: 1.1 }}
        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
          isUser 
            ? 'bg-gradient-to-br from-indigo-500/30 to-purple-500/30 border border-indigo-500/20' 
            : 'bg-white/[0.04] border border-white/[0.06]'
        }`}
      >
        {isUser ? (
          <span className="text-xs font-bold text-indigo-400">U</span>
        ) : (
          <Bot className="w-4 h-4 text-white/40" />
        )}
      </motion.div>
      <div className={`max-w-[70%] ${isUser ? 'items-end' : 'items-start'} flex flex-col gap-2`}>
        <GlassCard hover={false} className={`px-5 py-3.5 ${isUser ? 'rounded-tr-sm' : 'rounded-tl-sm'}`}>
          <p className="text-sm leading-relaxed text-white/80">{message.content}</p>
        </GlassCard>
        {message.actions && message.actions.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-1">
            {message.actions.map((action, i) => {
              const Icon = getActionIcon(action.type);
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.1 + i * 0.05 }}
                  whileHover={{ scale: 1.05 }}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-medium border ${getActionColor(action.status)}`}
                >
                  <Icon className="w-3 h-3" />
                  <span className="truncate max-w-[150px]">{action.label}</span>
                  <ChevronRight className="w-2.5 h-2.5 opacity-50" />
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}
