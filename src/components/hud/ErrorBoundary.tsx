import { Component, type ReactNode } from 'react';

/** Fallback jujur bila HUD/engine gagal render: pesan + muat ulang. */
export function HudErrorFallback({ message }: { message?: string }) {
  return (
    <div className="error-fallback" role="alert">
      <div className="error-card">
        <h1>AI Agent Living World gagal dimuat</h1>
        <p>
          Terjadi kesalahan saat menampilkan dunia/HUD. Status agent tidak
          berubah oleh kegagalan ini. Muat ulang halaman untuk mencoba lagi.
        </p>
        {message && <p className="error-detail">{message}</p>}
        <button type="button" className="btn-primary"
          onClick={() => window.location.reload()}>
          Muat ulang
        </button>
      </div>
    </div>
  );
}

interface State { error: Error | null }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    // tetap terlihat di console untuk diagnosis; UI menampilkan fallback
    console.error('Living World HUD error:', error);
  }

  render() {
    if (this.state.error) {
      return <HudErrorFallback message={this.state.error.message} />;
    }
    return this.props.children;
  }
}
