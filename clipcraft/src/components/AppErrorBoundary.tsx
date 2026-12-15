import React from "react";

type State = { error: Error | null };

/**
 * Uncaught render errors otherwise leave Tauri/WebKit showing a blank white webview.
 */
export class AppErrorBoundary extends React.Component<
  React.PropsWithChildren,
  State
> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error("RenderEdit UI crash:", error, info.componentStack);
  }

  render(): React.ReactNode {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: "100dvh",
            margin: 0,
            padding: "2rem",
            background: "#2c3333",
            color: "#9db2bf",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          <h1 style={{ fontSize: "1.25rem", marginTop: 0 }}>RenderEdit Studio</h1>
          <p>Something went wrong loading the editor.</p>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              fontSize: "0.85rem",
              background: "#27374d",
              padding: "1rem",
              borderRadius: 8,
            }}
          >
            {this.state.error.message}
          </pre>
          <button
            type="button"
            style={{
              marginTop: "1rem",
              padding: "0.5rem 1rem",
              cursor: "pointer",
            }}
            onClick={() => this.setState({ error: null })}
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}