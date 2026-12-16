import '@fontsource-variable/onest'
import { Component, ErrorInfo, ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import './styles/index.css'

document.documentElement.classList.toggle('is-electron', Boolean(window.volna?.isElectron))

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Volna UI error:', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="fatal-error">
          <div className="fatal-error-card">
            <div className="fatal-error-title">Что-то пошло не так</div>
            <p className="fatal-error-text">Интерфейс столкнулся с непредвиденной ошибкой. Попробуйте перезапустить приложение.</p>
            <pre className="fatal-error-detail">{this.state.error.message}</pre>
            <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
              Перезапустить
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <HashRouter>
      <App />
    </HashRouter>
  </ErrorBoundary>,
)
