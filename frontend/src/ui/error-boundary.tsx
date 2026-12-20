import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from './button'
import { RefreshIcon } from './icons'
import './error-boundary.css'

export interface ErrorBoundaryProps {
  readonly children: ReactNode
  /** `root` fills the page; `panel` sits inside a feature panel. */
  readonly variant?: 'root' | 'panel'
  readonly fallbackTitle?: string
  readonly fallbackMessage?: string
  /** Test seam; defaults to reloading the page. */
  readonly onReload?: () => void
}

interface ErrorBoundaryState {
  readonly hasError: boolean
}

/** Catches render errors so one feature panel cannot unmount the map shell. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('NUSGo render error:', error, info.componentStack)
  }

  private readonly handleReload = (): void => {
    if (this.props.onReload) {
      this.props.onReload()
      return
    }
    window.location.reload()
  }

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children

    const variant = this.props.variant ?? 'panel'
    const title = this.props.fallbackTitle
      ?? (variant === 'root' ? 'Something went wrong' : 'This panel could not be displayed')
    const message = this.props.fallbackMessage
      ?? (variant === 'root' ? 'Reload NUSGo to try again.' : 'Reload to try again.')

    return (
      <div className={`error-boundary error-boundary-${variant}`} role="alert">
        <p className="error-boundary-title">{title}</p>
        <p className="error-boundary-message">{message}</p>
        <div className="error-boundary-actions">
          <Button variant="primary" label="Reload" icon={<RefreshIcon />} onClick={this.handleReload} />
        </div>
      </div>
    )
  }
}
