import { Component } from "react";
import { AlertCircle } from "lucide-react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("[VoiceBill] Uncaught UI error:", error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetAndReload = () => {
    try {
      localStorage.removeItem("voicebill-custom-catalog");
      localStorage.removeItem("voicebill-daily-sales");
      localStorage.removeItem("voicebill-shop-settings-meta");
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const message =
      this.state.error?.message || "An unexpected error occurred";

    return (
      <div className="flex min-h-screen items-center justify-center bg-paper p-6 text-ink dark:bg-night dark:text-chalk">
        <div className="w-full max-w-sm rounded-2xl border hairline bg-sheet p-6 dark:bg-nightCard">
          <div className="flex items-center gap-2.5 text-negative">
            <AlertCircle className="h-5 w-5" strokeWidth={1.5} />
            <h1 className="text-base font-medium text-ink dark:text-chalk">
              Screen could not render
            </h1>
          </div>
          <p className="mt-2 break-words font-mono text-xs leading-relaxed text-inkSecondary dark:text-chalkSecondary">
            {message}
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="h-10 w-full rounded-lg bg-accent px-4 text-sm font-medium text-sheet hover:bg-accentHover dark:bg-chalk dark:text-night"
            >
              Reload VoiceBill
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="h-9 w-full rounded-lg border hairline bg-paper px-4 text-xs font-medium text-inkSecondary hover:bg-well hover:text-ink dark:bg-night dark:text-chalkSecondary dark:hover:bg-nightWell dark:hover:text-chalk"
            >
              Clear cached settings and reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
