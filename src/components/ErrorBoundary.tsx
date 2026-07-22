"use client";

import React from "react";

interface Props {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  name?: string;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export default class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`[ErrorBoundary:${this.props.name ?? "unknown"}]`, error, info);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      // Default fallback: glass panel with error message
      return (
        <div
          className="glass-panel px-4 py-3 flex flex-col items-center gap-2"
          style={{ maxWidth: 320 }}
        >
          <div className="flex items-center gap-2">
            <span className="text-accent-red text-lg" aria-hidden="true">⚠</span>
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "#ef4444" }}>
              Component Error
            </span>
          </div>
          <p className="text-[10px] text-center leading-relaxed" style={{ color: "#64748b" }}>
            {this.props.name ? `The ${this.props.name} component` : "A component"} encountered an error and
            could not render. Check the console for details.
          </p>
        </div>
      );
    }

    return this.props.children;
  }
}
