import {
  Bot,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Cpu,
  Globe,
  MessageSquareText,
  Mic,
  PauseCircle,
} from 'lucide-react';
import { CAPABILITY_MODULES, type CapabilityModuleDescriptor, type UiLanguage } from '../core/capabilities';
import type { UiCopy } from '../core/i18n';

interface ModulesViewProps {
  copy: UiCopy;
  uiLanguage: UiLanguage;
  serverAiReady: boolean | null;
}

function getModuleIcon(id: CapabilityModuleDescriptor['id']) {
  switch (id) {
    case 'online-chat':
      return MessageSquareText;
    case 'voice-input':
      return Mic;
    case 'memory-system':
      return BrainCircuit;
    case 'offline-ai':
      return Cpu;
    case 'internet-research':
      return Globe;
    case 'autonomous-tasks':
      return Bot;
  }
}

export function ModulesView({ copy, uiLanguage, serverAiReady }: ModulesViewProps) {
  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
            {copy.modulesTitle}
          </h1>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl leading-relaxed">
            {copy.modulesSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CAPABILITY_MODULES.map((mod) => {
            const Icon = getModuleIcon(mod.id);
            const isActive =
              mod.status === 'active' &&
              (mod.id !== 'online-chat' || serverAiReady !== false);
            const isPlanned = mod.status === 'planned';

            const statusText =
              mod.id === 'online-chat' && serverAiReady === false
                ? uiLanguage === 'hi'
                  ? 'API कुंजी आवश्यक'
                  : 'Needs Server Key'
                : uiLanguage === 'hi'
                  ? mod.statusLabelHi
                  : mod.statusLabel;

            return (
              <div
                key={mod.id}
                className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                          isActive
                            ? 'bg-sky-400/10 border-sky-400/25 text-sky-400'
                            : isPlanned
                              ? 'bg-amber-400/10 border-amber-400/20 text-amber-300'
                              : 'bg-white/[0.04] border-white/[0.08] text-slate-400'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-medium text-white truncate">
                          {uiLanguage === 'hi' ? mod.nameHi : mod.name}
                        </h2>
                        <div className="flex items-center gap-1.5 text-xs mt-0.5">
                          {isActive ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          ) : isPlanned ? (
                            <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          ) : (
                            <PauseCircle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                          <span
                            className={
                              isActive
                                ? 'text-sky-300'
                                : isPlanned
                                  ? 'text-amber-300'
                                  : 'text-slate-400'
                            }
                          >
                            {statusText}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="text-sm text-slate-200 leading-relaxed">
                    {uiLanguage === 'hi' ? mod.summaryHi : mod.summary}
                  </p>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {uiLanguage === 'hi' ? mod.honestNoteHi : mod.honestNote}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-slate-500 font-mono">
                  <span>{mod.architectureSlot}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
