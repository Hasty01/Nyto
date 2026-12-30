import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center p-6 text-center bg-[var(--nyto-bg)] text-[var(--nyto-text)] gap-4">
          <img
            src="./assets/aistudio/nyto-app-icon-1024_4120ac56.png"
            alt="NYTO"
            width={56}
            height={56}
            className="object-contain"
          />
          <h1 className="text-lg font-semibold">Something went wrong</h1>
          <p className="text-sm text-[var(--nyto-text-secondary)] max-w-sm">
            Your local notes and tasks remain safe on your device. {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-5 rounded-lg bg-[#168BFF] text-white text-sm font-medium cursor-pointer"
          >
            Reload NYTO
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
