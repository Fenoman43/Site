import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error from ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
      <div className="site-shell px-1 py-4 sm:px-0">
          <div className="p-6 rounded-[2rem] bg-red-950/20 border border-red-500/20 text-center flex flex-col items-center justify-center gap-2">
            <h2 className="text-red-400 text-sm font-black uppercase tracking-widest">Sohbet Yüklenemedi</h2>
            <p className="text-red-300/60 text-xs">{this.state.error?.message || 'Bilinmeyen bir hata oluştu.'}</p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
