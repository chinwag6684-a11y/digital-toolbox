import { useEffect, useState } from 'react'
import './ApiStatusIndicator.css'

interface ApiStatusIndicatorProps {
  position?: 'top-right' | 'bottom-right' | 'top-left' | 'bottom-left'
}

export function ApiStatusIndicator({ position = 'bottom-right' }: ApiStatusIndicatorProps) {
  const [status, setStatus] = useState<'checking' | 'msw' | 'real' | 'error'>('checking')
  const [details, setDetails] = useState<string>('')

  useEffect(() => {
    if (!import.meta.env.DEV) return

    const checkApiStatus = async () => {
      try {
        const apiUrl = import.meta.env.VITE_API_BASE_URL
        if (!apiUrl) {
          setStatus('msw')
          setDetails('MSW Active — VITE_API_BASE_URL not set')
          return
        }

        const response = await fetch(`${apiUrl.replace(/\/+$/, '')}/health`, {
          method: 'GET',
          credentials: 'include',
          signal: AbortSignal.timeout(3000),
        })

        if (response.ok) {
          setStatus('real')
          setDetails(`Real API Connected — ${apiUrl}`)
        } else {
          setStatus('error')
          setDetails(`API Error: ${response.status} — ${apiUrl}`)
        }
      } catch {
        setStatus('msw')
        setDetails('MSW Active — Real API unreachable')
      }
    }

    checkApiStatus()
    const interval = setInterval(checkApiStatus, 30000)
    return () => clearInterval(interval)
  }, [])

  if (!import.meta.env.DEV) return null

  const statusConfig = {
    checking: { label: 'Checking...', class: 'status-checking', icon: '⏳' },
    msw: { label: 'MSW Mock', class: 'status-msw', icon: '🔧' },
    real: { label: 'Real API', class: 'status-real', icon: '✅' },
    error: { label: 'API Error', class: 'status-error', icon: '❌' },
  }

  const config = statusConfig[status]
  const positionClasses = {
    'top-right': 'top-4 right-4',
    'bottom-right': 'bottom-4 right-4',
    'top-left': 'top-4 left-4',
    'bottom-left': 'bottom-4 left-4',
  }

  return (
    <div
      className={`api-status-indicator ${config.class} ${positionClasses[position]}`}
      title={details}
      role="status"
      aria-live="polite"
    >
      <span className="status-icon" aria-hidden="true">{config.icon}</span>
      <span className="status-label">{config.label}</span>
      <span className="status-tooltip">{details}</span>
    </div>
  )
}