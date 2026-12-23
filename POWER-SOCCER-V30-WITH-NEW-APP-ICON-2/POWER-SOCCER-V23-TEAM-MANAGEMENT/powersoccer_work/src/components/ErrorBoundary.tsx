import React from 'react';

interface State { hasError: boolean; }
export class ErrorBoundary extends React.Component<React.PropsWithChildren, State> {
  state: State = { hasError: false };
  static getDerivedStateFromError(): State { return { hasError: true }; }
  componentDidCatch(error: Error, info: React.ErrorInfo) { console.error('Power Soccer render error:', error, info); }
  render() {
    if (this.state.hasError) return <main className="grid min-h-screen place-items-center bg-[#050b15] p-6 text-center text-white"><div className="max-w-md"><h1 className="font-display text-3xl font-extrabold">POWER SOCCER</h1><p className="mt-3 text-slate-300">Something went wrong while loading this screen.</p><button className="mt-5 rounded-lg bg-amber-400 px-5 py-3 font-bold text-slate-950" onClick={() => window.location.reload()}>Reload game</button></div></main>;
    return this.props.children;
  }
}
