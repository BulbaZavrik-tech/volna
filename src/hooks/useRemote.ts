import { DependencyList, useEffect, useRef, useState } from 'react'
import { isAbortError, safeError } from '../lib/format'

export interface RemoteState<T> {
  data: T | null
  loading: boolean
  error: string | null
  reload: () => void
}

/**
 * Загрузка удалённых данных с отменой устаревших запросов.
 * `reload()` игнорирует кэш и запрашивает свежие данные.
 */
export function useRemote<T>(loader: (signal: AbortSignal, force: boolean) => Promise<T>, deps: DependencyList): RemoteState<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [nonce, setNonce] = useState(0)
  const loaderRef = useRef(loader)
  loaderRef.current = loader
  const forceNextRef = useRef(false)
  const depsKeyRef = useRef<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let alive = true
    const depsKey = JSON.stringify(deps)
    if (depsKeyRef.current !== depsKey) {
      depsKeyRef.current = depsKey
      setData(null)
    }
    const force = forceNextRef.current
    forceNextRef.current = false
    setLoading(true)
    setError(null)
    loaderRef
      .current(controller.signal, force)
      .then((result) => {
        if (!alive) return
        setData(result)
        setLoading(false)
      })
      .catch((reason: unknown) => {
        if (!alive || controller.signal.aborted || isAbortError(reason)) return
        setError(safeError(reason, 'Не удалось загрузить данные'))
        setLoading(false)
      })
    return () => {
      alive = false
      controller.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce])

  return {
    data,
    loading,
    error,
    reload: () => {
      forceNextRef.current = true
      setNonce((n) => n + 1)
    },
  }
}
