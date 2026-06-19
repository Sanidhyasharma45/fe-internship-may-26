import { useState, useEffect, useRef } from 'react'
import { searchItems } from '../services/mockApi'
import type { Item } from '../types'

interface UseSearchResult {
  query: string
  setQuery: (q: string) => void
  results: Item[]
  isLoading: boolean
  error: string | null
}

const DEBOUNCE_MS = 300

// Reads the initial query from the URL (?q=react) so a shared/refreshed
// link preserves the search the user was looking at.
function getInitialQuery(): string {
  if (typeof window === 'undefined') return ''
  return new URLSearchParams(window.location.search).get('q') ?? ''
}

export function useSearch(): UseSearchResult {
  const [query, setQuery] = useState(getInitialQuery)
  const [results, setResults] = useState<Item[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Tracks the most recent request so a slower, older response
  // can never overwrite a newer one (stale-response prevention).
  const latestRequestId = useRef(0)

  // Keep the URL's ?q= param in sync with the query, without adding
  // a new history entry per keystroke.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (query) {
      params.set('q', query)
    } else {
      params.delete('q')
    }
    const newUrl = `${window.location.pathname}${params.toString() ? `?${params}` : ''}`
    window.history.replaceState(null, '', newUrl)
  }, [query])

  useEffect(() => {
    let isMounted = true
    const requestId = ++latestRequestId.current

    const timer = setTimeout(async () => {
      setIsLoading(true)
      setError(null)

      try {
        const data = await searchItems(query)

        if (!isMounted || requestId !== latestRequestId.current) {
          return // a newer request superseded this one, or we unmounted
        }
        setResults(data)
      } catch (err) {
        if (!isMounted || requestId !== latestRequestId.current) {
          return
        }
        setError(err instanceof Error ? err.message : 'Something went wrong')
        setResults([])
      } finally {
        if (isMounted && requestId === latestRequestId.current) {
          setIsLoading(false)
        }
      }
    }, DEBOUNCE_MS)

    return () => {
      isMounted = false
      clearTimeout(timer)
    }
  }, [query])

  return { query, setQuery, results, isLoading, error }
}
