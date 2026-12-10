import { Component, type ReactNode, type ErrorInfo } from 'react'
import './ErrorBoundary.css'

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
  errorInfo: ErrorInfo | null
}

interface ErrorBoundaryProps {
  children: ReactNode
  fallback?: ReactNode
  onError?: (error: Error, errorInfo: ErrorInfo) => void
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    error: null,
    errorInfo: null,
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ error, errorInfo })
    this.props.onError?.(error, errorInfo)
    console.error('ErrorBoundary caught:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }
      return (
        <ErrorDisplay
          error={this.state.error}
          onRetry={() => this.setState({ hasError: false, error: null, errorInfo: null })}
        />
      )
    }

    return this.props.children
  }
}

interface ErrorDisplayProps {
  error: Error | null
  onRetry: () => void
}

function ErrorDisplay({ error, onRetry }: ErrorDisplayProps) {
  return (
    <div className="error-boundary" role="alert">
      <div className="error-content">
        <span className="error-icon" aria-hidden="true">⚠️</span>
        <h2 className="error-title">Terjadi Kesalahan</h2>
        <p className="error-message">
          Maaf, terjadi kesalahan tak terduga. Tim kami telah diberitahu.
        </p>
        {error && (
          <details className="error-details">
            <summary>Detail Teknis</summary>
            <pre className="error-stack">{error.message}</pre>
            {error.stack && <pre className="error-stack">{error.stack}</pre>}
          </details>
        )}
        <div className="error-actions">
          <button className="btn-primary" onClick={onRetry}>
            Coba Lagi
          </button>
          <a href="/" className="btn-outline">
            Kembali ke Beranda
          </a>
        </div>
      </div>
    </div>
  )
}

export function ErrorState({
  title = 'Terjadi Kesalahan',
  message,
  onRetry,
  retryLabel = 'Coba Lagi',
  showHomeLink = true,
}: {
  title?: string
  message?: string
  onRetry?: () => void
  retryLabel?: string
  showHomeLink?: boolean
}) {
  return (
    <div className="error-state" role="alert">
      <span className="error-icon" aria-hidden="true">⚠️</span>
      <h3 className="error-title">{title}</h3>
      {message && <p className="error-message">{message}</p>}
      <div className="error-actions">
        {onRetry && (
          <button className="btn-primary" onClick={onRetry}>
            {retryLabel}
          </button>
        )}
        {showHomeLink && (
          <a href="/" className="btn-outline">
            Kembali ke Beranda
          </a>
        )}
      </div>
    </div>
  )
}

export function NetworkErrorState({
  onRetry,
}: {
  onRetry?: () => void
}) {
  return (
    <ErrorState
      title="Tidak Dapat Terhubung"
      message="Periksa koneksi internet Anda atau coba lagi nanti. Jika masalah berlanjut, hubungi tim dukungan."
      onRetry={onRetry}
      retryLabel="Muat Ulang"
    />
  )
}

export function NotFoundState({
  resource = 'Halaman',
  onBack,
}: {
  resource?: string
  onBack?: () => void
}) {
  return (
    <ErrorState
      title={`${resource} Tidak Ditemukan`}
      message={`${resource} yang Anda cari tidak tersedia atau sudah dipindahkan.`}
      onRetry={onBack}
      retryLabel="Kembali"
      showHomeLink={false}
    />
  )
}