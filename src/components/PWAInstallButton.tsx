import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // If already running as an installed PWA, hide the button
  if (isInstalled) {
    return null;
  }

  // Chromium / Android / Desktop flow
  if (isInstallable) {
    return (
      <button
        onClick={install}
        className="flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-300 shadow-sm hover:bg-amber-500/25 transition-colors shrink-0"
        title="Install PocketVault as an app"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Install App</span>
      </button>
    );
  }

  // iOS Safari flow
  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700 hover:text-white transition-colors shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5 text-amber-400" />
          <span>Install PWA</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="my-auto w-full max-w-sm rounded-2xl border border-slate-300 bg-white shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#0F172A]">
                <h3 className="text-sm font-bold text-white">Install on iPhone / iPad</h3>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                  aria-label="Close install guide"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs text-slate-600 leading-relaxed bg-white">
                <p>1. Tap the <strong className="text-slate-900">Share</strong> button in the Safari toolbar at the bottom.</p>
                <p>2. Scroll down and select <strong className="text-blue-700">Add to Home Screen</strong>.</p>
                <p>3. Tap <strong className="text-slate-900">Add</strong> in the top-right corner to access PocketVault offline anytime.</p>
              </div>
              <div className="px-5 py-3 border-t border-slate-200 bg-[#F1F5F9]">
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="w-full rounded-lg bg-[#0F172A] py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
                >
                  Got It
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
