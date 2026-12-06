import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed.error) {
        readable = `Sync operation (${parsed.operationType || 'read'}) could not be completed: ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#0E3A7E] dark:bg-[#071124] text-white">
          <div className="max-w-lg w-full border border-white/20 bg-[#144694] dark:bg-[#0C1A36] rounded-xl p-8">
            <div className="flex items-center gap-3 text-[#F5C451] mb-4">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h2 className="text-xl font-editorial font-semibold">Something interrupted your reading</h2>
            </div>
            <p className="text-sm text-white/80 leading-relaxed mb-6 break-words">
              {this.state.message}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F5C451] text-[#071124] font-semibold text-sm hover:bg-[#f7cf6d] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Return to Library
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
