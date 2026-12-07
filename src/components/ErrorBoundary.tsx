import { Component, type ErrorInfo, type ReactNode } from 'react'
import { CircleAlert, RotateCcw } from 'lucide-react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('LabFlow encountered an application error.', error, errorInfo.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return <main className="grid min-h-screen place-items-center bg-canvas p-6"><section className="panel max-w-md p-8 text-center"><CircleAlert className="mx-auto mb-4 text-[#DC2626]" size={30} /><h1 className="text-xl font-semibold text-ink">Something went wrong</h1><p className="mt-2 text-sm leading-6 text-muted">LabFlow could not render this view. Reload the page to try again.</p><button className="primary-button mx-auto mt-5" onClick={() => window.location.reload()} type="button"><RotateCcw size={15} /> Reload application</button></section></main>
    }
    return this.props.children
  }
}