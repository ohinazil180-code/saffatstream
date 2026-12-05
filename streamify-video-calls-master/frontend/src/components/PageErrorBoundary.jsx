import { Component } from "react";

class PageErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Page failed to render:", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <main className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-6 text-center">
        <p role="alert" className="text-lg font-semibold">
          This page could not open.
        </p>
        <p className="max-w-md break-words text-sm opacity-70">{this.state.error.message}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-11 rounded-xl bg-emerald-300 px-5 font-semibold text-[#10221c]"
        >
          Reload
        </button>
      </main>
    );
  }
}

export default PageErrorBoundary;
