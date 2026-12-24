import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Settings as SettingsIcon,
  Key,
  Palette,
  Bell,
  Shield,
  Save,
  ChevronRight,
  Check,
  Sparkles,
} from 'lucide-react';
import { llmProfiles } from '../data/mockData';
import GlassCard from '../components/GlassCard';

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } }
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } }
};

export default function Settings() {
  const [activeTab, setActiveTab] = useState('llm');
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const tabs = [
    { id: 'llm', label: 'Neural Models', icon: Key },
    { id: 'appearance', label: 'Visual Matrix', icon: Palette },
    { id: 'notifications', label: 'Signal Feed', icon: Bell },
    { id: 'security', label: 'Defense Grid', icon: Shield },
  ];

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="p-8 max-w-5xl mx-auto"
    >
      {/* Header */}
      <motion.div variants={item} className="mb-8">
        <div className="flex items-center gap-3">
          <motion.div
            animate={{ rotate: [0, 360] }}
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
          >
            <SettingsIcon className="w-7 h-7 text-indigo-400 drop-shadow-[0_0_10px_rgba(99,102,241,0.6)]" />
          </motion.div>
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-white via-indigo-200 to-purple-400 bg-clip-text text-transparent">
              Configuration
            </h1>
            <p className="text-white/40 text-sm mt-1">System parameters and neural model settings</p>
          </div>
        </div>
      </motion.div>

      <div className="flex gap-8">
        {/* Tabs */}
        <motion.div variants={item} className="w-52 shrink-0">
          <nav className="space-y-1.5">
            {tabs.map((tab, i) => (
              <motion.button
                key={tab.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1 }}
                onClick={() => setActiveTab(tab.id)}
                whileHover={{ x: 4 }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                  activeTab === tab.id
                    ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-[0_0_20px_rgba(99,102,241,0.1)]'
                    : 'text-white/40 hover:text-white/60 hover:bg-white/[0.02] border border-transparent'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </motion.button>
            ))}
          </nav>
        </motion.div>

        {/* Content */}
        <motion.div variants={item} className="flex-1">
          {activeTab === 'llm' && <LLMSettings />}
          {activeTab === 'appearance' && <AppearanceSettings />}
          {activeTab === 'notifications' && <NotificationSettings />}
          {activeTab === 'security' && <SecuritySettings />}

          {/* Save Button */}
          <div className="mt-8 flex justify-end">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleSave}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-medium transition-all ${
                saved
                  ? 'bg-emerald-500 text-white shadow-[0_0_30px_rgba(52,211,153,0.3)]'
                  : 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-[0_0_30px_rgba(99,102,241,0.3)]'
              }`}
            >
              {saved ? (
                <>
                  <Check className="w-4 h-4" />
                  Configuration Saved
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Configuration
                </>
              )}
            </motion.button>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

function LLMSettings() {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-400" />
          Neural Model Profiles
        </h3>
        <p className="text-xs text-white/40 mt-1">Configure AI language models for your agents</p>
      </div>

      <div className="space-y-3">
        {llmProfiles.map((profile, i) => (
          <motion.div
            key={profile.id}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1 }}
          >
            <GlassCard className="p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    profile.isDefault ? 'bg-indigo-500/10 border border-indigo-500/20' : 'bg-white/[0.03] border border-white/[0.06]'
                  }`}>
                    <Key className={`w-5 h-5 ${profile.isDefault ? 'text-indigo-400' : 'text-white/40'}`} />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">{profile.name}</p>
                    <p className="text-[10px] text-white/30">{profile.provider} · <span className="font-mono">{profile.model}</span></p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {profile.isDefault && (
                    <span className="text-[10px] px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-400 font-medium border border-indigo-500/20">
                      Default
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-white/20" />
                </div>
              </div>
            </GlassCard>
          </motion.div>
        ))}
      </div>

      <motion.button 
        whileHover={{ scale: 1.02 }}
        className="flex items-center gap-2 px-4 py-3 rounded-xl border border-dashed border-indigo-500/20 hover:border-indigo-500/30 text-xs text-indigo-400/60 hover:text-indigo-400 transition-all w-full justify-center bg-indigo-500/[0.02]"
      >
        <Sparkles className="w-3 h-3" />
        <span>Add new neural model</span>
      </motion.button>
    </div>
  );
}

function AppearanceSettings() {
  const [theme, setTheme] = useState('dark');

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Palette className="w-4 h-4 text-purple-400" />
          Visual Matrix
        </h3>
        <p className="text-xs text-white/40 mt-1">Customize the visual experience</p>
      </div>

      <GlassCard className="p-5">
        <label className="text-xs font-medium text-white/60 block mb-3">Render Mode</label>
        <div className="flex gap-3">
          {['dark', 'light', 'system'].map((t) => (
            <motion.button
              key={t}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setTheme(t)}
              className={`px-5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                theme === t
                  ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.1)]'
                  : 'bg-white/[0.02] text-white/40 border border-white/[0.06] hover:border-white/[0.1]'
              }`}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </motion.button>
          ))}
        </div>
      </GlassCard>

      <GlassCard className="p-5">
        <label className="text-xs font-medium text-white/60 block mb-3">Accent Frequency</label>
        <div className="flex gap-2">
          {['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#3b82f6'].map((color) => (
            <motion.button
              key={color}
              whileHover={{ scale: 1.2 }}
              whileTap={{ scale: 0.9 }}
              className="w-9 h-9 rounded-xl border-2 border-transparent hover:border-white/20 transition-all"
              style={{ backgroundColor: color, boxShadow: `0 0 15px ${color}40` }}
            />
          ))}
        </div>
      </GlassCard>

      <GlassCard className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-white">Holographic Mode</p>
            <p className="text-[10px] text-white/30 mt-0.5">Enable advanced visual effects</p>
          </div>
          <ToggleSwitch defaultChecked />
        </div>
      </GlassCard>
    </div>
  );
}

function NotificationSettings() {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Bell className="w-4 h-4 text-amber-400" />
          Signal Feed
        </h3>
        <p className="text-xs text-white/40 mt-1">Control agent communication channels</p>
      </div>

      <div className="space-y-3">
        {[
          { label: 'Agent Completion', desc: 'Notify when neural agent finishes task', default: true },
          { label: 'Flow Results', desc: 'Notify when automations complete', default: true },
          { label: 'Error Alerts', desc: 'Notify on system anomalies', default: true },
          { label: 'Weekly Digest', desc: 'Receive weekly activity summary', default: false },
        ].map((setting, i) => (
          <motion.div
            key={setting.label}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1 }}
          >
            <GlassCard className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-white">{setting.label}</p>
                  <p className="text-[10px] text-white/30 mt-0.5">{setting.desc}</p>
                </div>
                <ToggleSwitch defaultChecked={setting.default} />
              </div>
            </GlassCard>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function SecuritySettings() {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-400" />
          Defense Grid
        </h3>
        <p className="text-xs text-white/40 mt-1">Security protocols and access control</p>
      </div>

      <GlassCard className="p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-sm text-white">Access Key</p>
            <p className="text-[10px] text-white/30 mt-0.5">Authentication token for backend connections</p>
          </div>
          <motion.button 
            whileHover={{ scale: 1.05 }}
            className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
          >
            Regenerate
          </motion.button>
        </div>
        <code className="block px-4 py-2.5 bg-black/30 rounded-xl text-xs text-white/50 font-mono border border-white/[0.04]">
          sk-••••••••••••••••••••••••a3f8
        </code>
      </GlassCard>

      <GlassCard className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-white">Sandbox Protocol</p>
            <p className="text-[10px] text-white/30 mt-0.5">Isolate agents in secure containers</p>
          </div>
          <ToggleSwitch defaultChecked />
        </div>
      </GlassCard>

      <GlassCard className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-white">Auto-Lock</p>
            <p className="text-[10px] text-white/30 mt-0.5">Secure session after inactivity</p>
          </div>
          <ToggleSwitch />
        </div>
      </GlassCard>
    </div>
  );
}

function ToggleSwitch({ defaultChecked = false }: { defaultChecked?: boolean }) {
  const [checked, setChecked] = useState(defaultChecked);

  return (
    <motion.button
      onClick={() => setChecked(!checked)}
      className={`relative w-11 h-6 rounded-full transition-colors ${
        checked ? 'bg-indigo-500/30 border border-indigo-500/30' : 'bg-white/5 border border-white/[0.06]'
      }`}
      whileTap={{ scale: 0.95 }}
    >
      <motion.div
        animate={{ x: checked ? 22 : 3 }}
        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        className={`absolute top-1 w-3.5 h-3.5 rounded-full ${
          checked ? 'bg-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.6)]' : 'bg-white/40'
        }`}
      />
    </motion.button>
  );
}
