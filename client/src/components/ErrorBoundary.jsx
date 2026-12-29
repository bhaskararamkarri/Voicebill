import { Component } from "react";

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
      this.state.error?.message || "An unexpected error occurred in the UI.";

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F6F2] p-5 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-6 text-center shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
            <span className="text-xl font-black">!</span>
          </div>
          <h1 className="mt-4 text-lg font-extrabold tracking-tight">
            Something went wrong
          </h1>
          <p className="mt-1.5 break-words text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            {message}
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              Reload VoiceBill
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-4 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Clear cached settings &amp; reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
