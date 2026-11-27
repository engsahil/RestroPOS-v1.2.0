import React from 'react';

type State = { hasError: boolean };
export default class ErrorBoundary extends React.Component<React.PropsWithChildren, State> {
  state: State = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(error: Error) { console.error('RestroPOS rendering error:', error); }
  render() {
    if (this.state.hasError) return <main className="fatal-error"><div className="fatal-error-mark">!</div><h1>Something went wrong</h1><p>Your local data has not been cleared. Reload the application to continue.</p><button className="button button-primary" onClick={() => window.location.reload()}>Reload application</button></main>;
    return this.props.children;
  }
}
