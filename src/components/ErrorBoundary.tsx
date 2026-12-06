import React from 'react';
import { ShieldAlert, RefreshCw, ExternalLink } from 'lucide-react';
import { resolvedFirebaseConfig } from '../services/firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error?.message || 'An unexpected error occurred.';
    let isQuotaError = false;

    try {
      const parsed = JSON.parse(readable) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        readable = parsed.error;
      }
    } catch {
      // Plain error message
    }

    if (
      readable.toLowerCase().includes('quota exceeded') ||
      readable.toLowerCase().includes('resource-exhausted')
    ) {
      isQuotaError = true;
    }

    return {
      hasError: true,
      message: readable,
      isQuotaError,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('PocketVault ErrorBoundary caught error:', error, info.componentStack);
  }

  handleRecover = () => {
    this.setState({ hasError: false, message: '', isQuotaError: false });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const upgradeUrl = `https://console.firebase.google.com/project/${resolvedFirebaseConfig.projectId}/firestore/databases/${resolvedFirebaseConfig.firestoreDatabaseId || '(default)'}/data?openUpgradeDialog=true`;

    return (
      <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-500/30 bg-[#111827] p-6 shadow-2xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/30 text-rose-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white">PocketVault Recovery</h1>
              <p className="text-xs text-slate-400">
                {this.state.isQuotaError
                  ? 'Daily Firebase free-tier quota limit reached'
                  : 'A cloud operation could not be completed'}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0B0F19] p-3.5 text-xs font-mono text-rose-300 break-words leading-relaxed">
            {this.state.message}
          </div>

          {this.state.isQuotaError && (
            <p className="text-xs text-slate-400 leading-relaxed">
              Free-tier database quotas reset daily at midnight Pacific Time, or you can upgrade your database plan in Firebase Console.{' '}
              <a
                href={upgradeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300 underline underline-offset-2"
              >
                <span>Open Database Console</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleRecover}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload PocketVault</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
