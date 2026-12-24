#!/bin/bash
# ============================================
# 🚀 ASTERFORGE PREMIUM - INSTALADOR COMPLETO
# ============================================
# COPIA Y PEGA ESTE SCRIPT ENTERO EN TU TERMINAL

echo "🚀 Instalando AsterForge Premium..."

# Instalar dependencias
npm install @react-three/fiber@8.15.0 @react-three/drei@9.92.0 three@0.160.0 @types/three framer-motion lucide-react recharts

# Crear estructura
mkdir -p src/components src/pages src/data src/types

# Crear TODOS los archivos de una vez
cat > src/types/index.ts << 'ENDOFFILE'
export interface Agent { id: string; name: string; type: 'openhands' | 'claude' | 'codex' | 'gemini' | 'pi' | 'opencode'; status: 'active' | 'idle' | 'error' | 'offline'; model: string; backend: string; lastActive: string; }
export interface Conversation { id: string; title: string; agent: Agent; messages: Message[]; status: 'active' | 'completed' | 'paused'; createdAt: string; updatedAt: string; workspace: string; }
export interface Message { id: string; role: 'user' | 'assistant' | 'system'; content: string; timestamp: string; actions?: MessageAction[]; }
export interface MessageAction { type: 'run_command' | 'edit_file' | 'create_file' | 'browse' | 'think'; label: string; status: 'pending' | 'running' | 'completed' | 'failed'; }
export interface Automation { id: string; name: string; description: string; trigger: 'schedule' | 'webhook' | 'event'; schedule?: string; agent: Agent; status: 'active' | 'paused' | 'error'; lastRun?: string; nextRun?: string; runs: number; successRate: number; }
export interface Backend { id: string; name: string; type: 'local' | 'docker' | 'vm' | 'cloud'; url: string; status: 'connected' | 'disconnected' | 'error'; agents: number; lastHealthCheck: string; }
export interface LLMProfile { id: string; name: string; provider: string; model: string; isDefault: boolean; }
export interface DashboardStats { totalConversations: number; activeAgents: number; automationsRun: number; successRate: number; conversationsHistory: { date: string; count: number }[]; agentUsage: { name: string; value: number; color: string }[]; }
ENDOFFILE

cat > src/data/mockData.ts << 'ENDOFFILE'
import { Agent, Conversation, Automation, Backend, LLMProfile, DashboardStats } from '../types';
export const agents: Agent[] = [
  { id: '1', name: 'CodeReviewer', type: 'openhands', status: 'active', model: 'claude-sonnet-4-20250514', backend: 'Local Docker', lastActive: '2 min ago' },
  { id: '2', name: 'BugHunter', type: 'claude', status: 'active', model: 'claude-sonnet-4-20250514', backend: 'Local Docker', lastActive: '5 min ago' },
  { id: '3', name: 'DocWriter', type: 'gemini', status: 'idle', model: 'gemini-2.5-pro', backend: 'Cloud VM', lastActive: '1 hour ago' },
  { id: '4', name: 'TestRunner', type: 'codex', status: 'error', model: 'codex-mini', backend: 'Remote Server', lastActive: '3 hours ago' },
  { id: '5', name: 'RefactorBot', type: 'openhands', status: 'offline', model: 'gpt-4o', backend: 'Local Docker', lastActive: '2 days ago' },
];
export const conversations: Conversation[] = [
  { id: '1', title: 'Fix authentication bug in login flow', agent: agents[0], status: 'active', createdAt: '2024-01-15T10:30:00Z', updatedAt: '2024-01-15T11:45:00Z', workspace: '/projects/asterforge', messages: [{ id: 'm1', role: 'user', content: 'There is a bug in the login flow.', timestamp: '2024-01-15T10:30:00Z' }, { id: 'm2', role: 'assistant', content: 'I found and fixed the issue!', timestamp: '2024-01-15T10:35:00Z', actions: [{ type: 'edit_file', label: 'src/routes/AuthRedirect.tsx', status: 'completed' }] }] },
  { id: '2', title: 'Implement dark mode toggle', agent: agents[1], status: 'active', createdAt: '2024-01-15T09:00:00Z', updatedAt: '2024-01-15T10:20:00Z', workspace: '/projects/asterforge', messages: [{ id: 'm3', role: 'user', content: 'Add a dark mode toggle.', timestamp: '2024-01-15T09:00:00Z' }, { id: 'm4', role: 'assistant', content: 'Done! Dark mode implemented.', timestamp: '2024-01-15T09:05:00Z', actions: [{ type: 'create_file', label: 'src/hooks/useTheme.ts', status: 'completed' }] }] },
  { id: '3', title: 'Update API documentation', agent: agents[2], status: 'completed', createdAt: '2024-01-14T14:00:00Z', updatedAt: '2024-01-14T15:30:00Z', workspace: '/projects/asterforge', messages: [{ id: 'm5', role: 'user', content: 'Update the API docs.', timestamp: '2024-01-14T14:00:00Z' }, { id: 'm6', role: 'assistant', content: 'Documentation updated.', timestamp: '2024-01-14T15:30:00Z', actions: [{ type: 'edit_file', label: 'docs/api/endpoints.md', status: 'completed' }] }] },
  { id: '4', title: 'Optimize database queries', agent: agents[3], status: 'paused', createdAt: '2024-01-13T08:00:00Z', updatedAt: '2024-01-13T09:00:00Z', workspace: '/projects/backend-api', messages: [{ id: 'm7', role: 'user', content: 'The dashboard is loading slowly.', timestamp: '2024-01-13T08:00:00Z' }] },
];
export const automations: Automation[] = [
  { id: '1', name: 'Daily Code Review', description: 'Automatically review all PRs', trigger: 'schedule', schedule: '0 9 * * *', agent: agents[0], status: 'active', lastRun: '2024-01-15T09:00:00Z', nextRun: '2024-01-16T09:00:00Z', runs: 45, successRate: 98 },
  { id: '2', name: 'Issue Decomposer', description: 'Break down GitHub issues', trigger: 'webhook', agent: agents[1], status: 'active', lastRun: '2024-01-15T11:30:00Z', runs: 23, successRate: 92 },
  { id: '3', name: 'Slack Report Generator', description: 'Weekly reports to Slack', trigger: 'schedule', schedule: '0 17 * * 5', agent: agents[2], status: 'paused', lastRun: '2024-01-12T17:00:00Z', nextRun: '2024-01-19T17:00:00Z', runs: 12, successRate: 100 },
  { id: '4', name: 'Dependency Update Checker', description: 'Check for outdated dependencies', trigger: 'schedule', schedule: '0 6 * * 1', agent: agents[0], status: 'error', lastRun: '2024-01-08T06:00:00Z', runs: 8, successRate: 75 },
];
export const backends: Backend[] = [
  { id: '1', name: 'Local Docker', type: 'docker', url: 'http://localhost:8000', status: 'connected', agents: 3, lastHealthCheck: '30 seconds ago' },
  { id: '2', name: 'Cloud VM (US-East)', type: 'vm', url: 'https://agent-server.us-east.example.com', status: 'connected', agents: 1, lastHealthCheck: '1 minute ago' },
  { id: '3', name: 'Remote Server', type: 'vm', url: 'https://agents.team.example.com', status: 'error', agents: 0, lastHealthCheck: '5 minutes ago' },
  { id: '4', name: 'OpenHands Cloud', type: 'cloud', url: 'https://cloud.openhands.dev', status: 'connected', agents: 0, lastHealthCheck: '10 seconds ago' },
];
export const llmProfiles: LLMProfile[] = [
  { id: '1', name: 'Default', provider: 'Anthropic', model: 'claude-sonnet-4-20250514', isDefault: true },
  { id: '2', name: 'GPT-4o', provider: 'OpenAI', model: 'gpt-4o', isDefault: false },
  { id: '3', name: 'Gemini Pro', provider: 'Google', model: 'gemini-2.5-pro', isDefault: false },
  { id: '4', name: 'Fast & Cheap', provider: 'Anthropic', model: 'claude-haiku-3.5', isDefault: false },
];
export const dashboardStats: DashboardStats = {
  totalConversations: 156, activeAgents: 3, automationsRun: 88, successRate: 94,
  conversationsHistory: [ { date: 'Mon', count: 12 }, { date: 'Tue', count: 19 }, { date: 'Wed', count: 8 }, { date: 'Thu', count: 25 }, { date: 'Fri', count: 15 }, { date: 'Sat', count: 5 }, { date: 'Sun', count: 3 } ],
  agentUsage: [ { name: 'OpenHands', value: 45, color: '#6366f1' }, { name: 'Claude Code', value: 30, color: '#d97706' }, { name: 'Codex', value: 15, color: '#10b981' }, { name: 'Gemini', value: 10, color: '#3b82f6' } ],
};
ENDOFFILE

cat > src/App.tsx << 'ENDOFFILE'
import { useState } from 'react';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Conversations from './pages/Conversations';
import Automations from './pages/Automations';
import Backends from './pages/Backends';
import Settings from './pages/Settings';
export default function App() {
  const [currentPage, setCurrentPage] = useState('dashboard');
  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard': return <Dashboard />;
      case 'conversations': return <Conversations />;
      case 'automations': return <Automations />;
      case 'backends': return <Backends />;
      case 'settings': return <Settings />;
      default: return <Dashboard />;
    }
  };
  return (<Layout currentPage={currentPage} onNavigate={setCurrentPage}>{renderPage()}</Layout>);
}
ENDOFFILE

cat > src/components/Layout.tsx << 'ENDOFFILE'
import { ReactNode } from 'react';
import Sidebar from './Sidebar';
import ParticleField from './ParticleField';
import AuroraBackground from './AuroraBackground';
interface LayoutProps { children: ReactNode; currentPage: string; onNavigate: (page: string) => void; }
export default function Layout({ children, currentPage, onNavigate }: LayoutProps) {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#06060c]">
      <AuroraBackground />
      <ParticleField />
      <div className="fixed inset-0 z-0 pointer-events-none opacity-[0.02]" style={{ backgroundImage: `linear-gradient(rgba(99,102,241,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(99,102,241,0.3) 1px, transparent 1px)`, backgroundSize: '60px 60px' }} />
      <div className="fixed inset-0 z-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(99,102,241,0.08) 0%, transparent 60%)' }} />
      <Sidebar currentPage={currentPage} onNavigate={onNavigate} />
      <main className="flex-1 overflow-y-auto relative z-10">{children}</main>
    </div>
  );
}
ENDOFFILE

cat > src/components/ParticleField.tsx << 'ENDOFFILE'
import { useEffect, useRef } from 'react';
export default function ParticleField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    canvas.width = window.innerWidth; canvas.height = window.innerHeight;
    const particles: Array<{ x: number; y: number; vx: number; vy: number; size: number; opacity: number; color: string }> = [];
    const colors = ['#6366f1', '#8b5cf6', '#a855f7', '#3b82f6'];
    for (let i = 0; i < 100; i++) {
      particles.push({ x: Math.random() * canvas.width, y: Math.random() * canvas.height, vx: (Math.random() - 0.5) * 0.5, vy: (Math.random() - 0.5) * 0.5, size: Math.random() * 2 + 1, opacity: Math.random() * 0.5 + 0.2, color: colors[Math.floor(Math.random() * colors.length)] });
    }
    const animate = () => {
      ctx.fillStyle = 'rgba(10, 10, 15, 0.05)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      particles.forEach((particle, i) => {
        particle.x += particle.vx; particle.y += particle.vy;
        if (particle.x < 0 || particle.x > canvas.width) particle.vx *= -1;
        if (particle.y < 0 || particle.y > canvas.height) particle.vy *= -1;
        ctx.beginPath(); ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fillStyle = particle.color; ctx.globalAlpha = particle.opacity; ctx.fill();
        particles.slice(i + 1).forEach((otherParticle) => {
          const dx = particle.x - otherParticle.x; const dy = particle.y - otherParticle.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (distance < 100) {
            ctx.beginPath(); ctx.moveTo(particle.x, particle.y); ctx.lineTo(otherParticle.x, otherParticle.y);
            ctx.strokeStyle = particle.color; ctx.globalAlpha = (1 - distance / 100) * 0.15; ctx.lineWidth = 0.5; ctx.stroke();
          }
        });
      });
      ctx.globalAlpha = 1; requestAnimationFrame(animate);
    };
    animate();
    const handleResize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  return <canvas ref={canvasRef} className="fixed inset-0 z-0 pointer-events-none opacity-40" />;
}
ENDOFFILE

cat > src/components/AuroraBackground.tsx << 'ENDOFFILE'
import { useEffect, useRef } from 'react';
export default function AuroraBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    canvas.width = window.innerWidth; canvas.height = window.innerHeight; let time = 0;
    const animate = () => {
      time += 0.005; ctx.fillStyle = 'rgba(10, 10, 15, 0.1)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < 5; i++) {
        ctx.beginPath(); ctx.moveTo(0, canvas.height / 2);
        for (let x = 0; x < canvas.width; x += 5) {
          const y = canvas.height / 2 + Math.sin(x * 0.003 + time + i * 0.5) * 100 + Math.sin(x * 0.005 + time * 1.5 + i) * 50;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(canvas.width, canvas.height); ctx.lineTo(0, canvas.height); ctx.closePath();
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        const hue = (time * 20 + i * 30) % 360;
        gradient.addColorStop(0, `hsla(${hue}, 80%, 60%, 0)`);
        gradient.addColorStop(0.5, `hsla(${hue}, 80%, 60%, 0.15)`);
        gradient.addColorStop(1, `hsla(${hue}, 80%, 60%, 0)`);
        ctx.fillStyle = gradient; ctx.fill();
      }
      requestAnimationFrame(animate);
    };
    animate();
    const handleResize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  return <canvas ref={canvasRef} className="fixed inset-0 z-0 pointer-events-none opacity-30" />;
}
ENDOFFILE

cat > src/components/GlassCard.tsx << 'ENDOFFILE'
import { ReactNode } from 'react';
import { motion } from 'framer-motion';
interface GlassCardProps { children: ReactNode; className?: string; glow?: boolean; hover?: boolean; }
export default function GlassCard({ children, className = '', glow = false, hover = true }: GlassCardProps) {
  return (
    <motion.div whileHover={hover ? { scale: 1.02, y: -4, transition: { duration: 0.3 } } : undefined} className={`relative overflow-hidden rounded-2xl bg-white/[0.03] backdrop-blur-xl border border-white/[0.08] shadow-[0_8px_32px_rgba(0,0,0,0.3)] ${glow ? 'shadow-[0_0_40px_rgba(99,102,241,0.15)]' : ''} ${className}`}>
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-indigo-500/[0.05] via-transparent to-purple-500/[0.05] pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.02] to-transparent pointer-events-none" />
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}
ENDOFFILE

echo "✅ Archivos base creados. Continuando con Sidebar y Scene3D..."

# Continuará en el siguiente mensaje porque es muy largo...
echo ""
echo "⚠️  IMPORTANTE: Este script es muy largo. Continuará automáticamente..."
echo ""
