import { Download, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import type { UiLanguage } from '../core/capabilities';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  uiLanguage: UiLanguage;
}

export function PWAInstallButton({ uiLanguage }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-sky-400/12 hover:bg-sky-400/20 border border-sky-400/30 text-xs font-medium text-sky-200 flex items-center justify-between gap-2 transition-colors whitespace-nowrap"
      >
        <span className="flex items-center gap-2 truncate">
          <Download className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="truncate">
            {uiLanguage === 'hi' ? 'ऐप इंस्टॉल करें (Android)' : 'Install App'}
          </span>
        </span>
        <Smartphone className="w-3.5 h-3.5 text-sky-400 shrink-0" />
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-slate-200 flex items-center justify-between gap-2 transition-colors whitespace-nowrap"
        >
          <span className="flex items-center gap-2 truncate">
            <Download className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="truncate">
              {uiLanguage === 'hi' ? 'होम स्क्रीन पर जोड़ें' : 'Add to Home Screen'}
            </span>
          </span>
          <Smartphone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#0D1119] border border-white/[0.1] p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-white">
                  {uiLanguage === 'hi' ? 'iPhone / iPad पर इंस्टॉल करें' : 'Install on iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-h-[40px] min-w-[40px] rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.06] flex items-center justify-center"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                {uiLanguage === 'hi'
                  ? '1. Safari टूलबार में Share बटन पर टैप करें।\n2. नीचे स्क्रॉल करें और "Add to Home Screen" चुनें।'
                  : '1. Tap the Share button in the Safari toolbar.\n2. Scroll down and tap "Add to Home Screen".'}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-sm font-medium transition-colors"
              >
                {uiLanguage === 'hi' ? 'समझ गया' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
