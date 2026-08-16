import React, { useEffect, useState } from 'react';
import { Laptop, Server, Activity, CheckCircle2, Cpu, Upload, Download, Radio } from 'lucide-react';

export interface DataLoadingModalProps {
  isOpen?: boolean;
  title?: string;
  subtitle?: string;
  pingMs?: number;
  inline?: boolean;
  onCancel?: () => void;
}

const STAGES = [
  { id: 'handshake', label: 'Handshake', icon: Radio, threshold: 25 },
  { id: 'request', label: 'Request Sent', icon: Upload, threshold: 55 },
  { id: 'processing', label: 'Processing', icon: Cpu, threshold: 80 },
  { id: 'receiving', label: 'Receiving Data', icon: Download, threshold: 100 },
];

export const DataLoadingModal: React.FC<DataLoadingModalProps> = ({
  isOpen = true,
  title = 'Establishing Secure Connection...',
  subtitle = 'Syncing system payload',
  pingMs = 24,
  inline = false,
  onCancel,
}) => {
  const [progress, setProgress] = useState(15);

  useEffect(() => {
    if (!isOpen) {
      setProgress(15);
      return;
    }

    // Smooth progress simulation ramping up to ~94% until complete
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 94) return 94;
        const delta = Math.floor(Math.random() * 8) + 4;
        return Math.min(prev + delta, 94);
      });
    }, 180);

    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen) return null;

  const currentStageIndex = STAGES.findIndex((s) => progress <= s.threshold);
  const activeStage = currentStageIndex === -1 ? STAGES[STAGES.length - 1] : STAGES[currentStageIndex];

  const estimatedSeconds = Math.max(1, Math.ceil((100 - progress) / 35));

  const content = (
    <div className="relative w-full max-w-xl bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-2xl p-6 sm:p-8 shadow-[0_10px_35px_rgba(139,92,246,0.15)] dark:shadow-[0_0_45px_rgba(139,92,246,0.25)] text-slate-900 dark:text-slate-100 overflow-hidden select-none font-sans transition-colors duration-200">
      {/* Background Cyber Grid Accent */}
      <div className="absolute inset-0 bg-[radial-gradient(#8b5cf6_1px,transparent_1px)] [background-size:16px_16px] opacity-15 dark:opacity-10 pointer-events-none" />
      
      {/* Top Header & Latency Indicator */}
      <div className="flex items-center justify-between mb-6 pb-3 border-b border-slate-200 dark:border-dark-border">
        <div className="flex items-center space-x-2.5">
          <div className="relative flex items-center justify-center">
            <span className="animate-ping absolute inline-flex h-3 w-3 rounded-full bg-brand-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-brand-500" />
          </div>
          <div>
            <h4 className="text-sm font-bold tracking-wide text-brand-600 dark:text-brand-400 uppercase font-mono">
              {title}
            </h4>
            <p className="text-xs text-slate-500 dark:text-dark-muted font-mono mt-0.5">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center space-x-2 bg-brand-50 dark:bg-brand-950/50 border border-brand-200 dark:border-brand-800/50 px-3 py-1 rounded-full text-xs font-mono text-brand-700 dark:text-brand-300 shadow-inner">
          <Activity className="w-3.5 h-3.5 animate-pulse text-brand-600 dark:text-brand-400" />
          <span>Ping: {pingMs}ms</span>
        </div>
      </div>

      {/* Stage Stepper Icons */}
      <div className="grid grid-cols-4 gap-2 mb-6 text-center">
        {STAGES.map((stage) => {
          const Icon = stage.icon;
          const isDone = progress > stage.threshold;
          const isActive = activeStage.id === stage.id;

          return (
            <div key={stage.id} className="flex flex-col items-center space-y-1.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-300 ${
                  isActive
                    ? 'bg-brand-500/15 dark:bg-brand-500/20 border-2 border-brand-500 text-brand-600 dark:text-brand-300 shadow-[0_0_15px_rgba(139,92,246,0.4)] scale-105'
                    : isDone
                    ? 'bg-brand-100/60 dark:bg-brand-950/60 border border-brand-300/40 dark:border-brand-700/40 text-brand-600 dark:text-brand-400'
                    : 'bg-slate-100 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600'
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                ) : (
                  <Icon className={`w-4 h-4 ${isActive ? 'animate-pulse' : ''}`} />
                )}
              </div>
              <span
                className={`text-[11px] font-mono transition-colors ${
                  isActive ? 'text-brand-600 dark:text-brand-300 font-semibold' : isDone ? 'text-slate-700 dark:text-slate-300' : 'text-slate-400 dark:text-slate-600'
                }`}
              >
                {stage.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Futuristic Pipeline Visualization (Client <-> Server) */}
      <div className="relative my-6 px-4 py-4 bg-slate-50 dark:bg-slate-900/80 rounded-xl border border-slate-200 dark:border-dark-border flex items-center justify-between">
        {/* Client Side */}
        <div className="flex flex-col items-center z-10">
          <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-950 border border-brand-500/40 flex items-center justify-center shadow-[0_0_12px_rgba(139,92,246,0.25)]">
            <Laptop className="w-6 h-6 text-brand-600 dark:text-brand-400" />
          </div>
          <span className="text-[11px] font-mono text-brand-700 dark:text-brand-300 mt-1.5 font-semibold">Client</span>
        </div>

        {/* Transmission Pipe */}
        <div className="relative flex-1 mx-4 h-5 bg-slate-200 dark:bg-slate-950 rounded-full border border-brand-500/30 overflow-hidden flex items-center px-1">
          {/* Animated Particles flowing across */}
          <div className="absolute inset-0 w-full h-full animate-data-flow opacity-75 dark:opacity-60" />
          <div className="w-4 h-4 rounded-full bg-brand-500 dark:bg-brand-400 shadow-[0_0_10px_#8b5cf6] animate-particle" />
        </div>

        {/* Server Side */}
        <div className="flex flex-col items-center z-10">
          <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-950 border border-brand-500 dark:border-brand-400 flex items-center justify-center shadow-[0_0_20px_rgba(139,92,246,0.5)] animate-pulse-glow">
            <Server className="w-6 h-6 text-brand-600 dark:text-brand-300" />
          </div>
          <span className="text-[11px] font-mono text-brand-700 dark:text-brand-300 mt-1.5 font-semibold">Server</span>
        </div>
      </div>

      {/* Progress Bar Container */}
      <div className="space-y-2 mt-4">
        <div className="relative w-full h-7 bg-slate-200/90 dark:bg-slate-900/90 rounded-full border border-brand-500/40 p-1 shadow-inner overflow-hidden flex items-center">
          {/* Neon Glow Bar Fill */}
          <div
            className="h-full bg-gradient-to-r from-brand-700 via-brand-500 to-indigo-400 rounded-full transition-all duration-300 ease-out shadow-[0_0_15px_rgba(139,92,246,0.8)] relative flex items-center justify-end pr-1"
            style={{ width: `${Math.max(8, progress)}%` }}
          >
            {/* Animated Dashed Overlay inside progress bar */}
            <div className="absolute inset-0 animate-data-flow rounded-full opacity-40" />
            <div className="w-3.5 h-3.5 rounded-full bg-white shadow-[0_0_8px_#ffffff] animate-ping" />
          </div>
        </div>

        {/* Progress Meta Info */}
        <div className="flex items-center justify-between text-xs font-mono text-slate-700 dark:text-slate-300 pt-1">
          <div className="flex items-center space-x-2 text-slate-500 dark:text-slate-400">
            <span>Estimated completion:</span>
            <span className="text-brand-600 dark:text-brand-400 font-bold">{estimatedSeconds} seconds</span>
          </div>

          <div className="text-xl font-bold tracking-wider text-brand-600 dark:text-brand-400 drop-shadow-[0_0_10px_rgba(139,92,246,0.5)]">
            {progress}%
          </div>
        </div>
      </div>

      {onCancel && (
        <div className="mt-5 text-center">
          <button
            onClick={onCancel}
            className="text-xs font-mono text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 underline transition-colors"
          >
            Cancel Request
          </button>
        </div>
      )}
    </div>
  );

  if (inline) {
    return <div className="py-6 flex justify-center">{content}</div>;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 hud-backdrop animate-fadeIn">
      {content}
    </div>
  );
};
