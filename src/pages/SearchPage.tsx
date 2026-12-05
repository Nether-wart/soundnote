import {
  ArrowUpRight,
  CalendarDays,
  Clock3,
  FileText,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { EmptyState, Spinner } from '../components/Feedback'
import { GroupChip } from '../components/RecordingCard'
import { StatusBadge } from '../components/StatusBadge'
import { Highlight } from '../components/Text'
import { useSession } from '../context/SessionContext'
import { formatClock, formatDateLong, formatDuration } from '../lib/format'
import type { SearchResponse } from '../types'

const SUGGESTIONS = ['会议', '灵感', '课堂', '待办', '这个', '声音']

export function SearchPage() {
  const { session } = useSession()
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') || ''
  const [input, setInput] = useState(query)
  const [data, setData] = useState<SearchResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (query !== input) setInput(query)
    // Only react to URL changes; typing is debounced separately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = input.trim()
      if (next === query) return
      setSearchParams(next ? { q: next } : {}, { replace: true })
    }, 320)
    return () => window.clearTimeout(timer)
  }, [input, query, setSearchParams])

  useEffect(() => {
    if (!query || !session?.canRead) {
      setData(null)
      setError(null)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    api
      .get<SearchResponse>(`/api/search?q=${encodeURIComponent(query)}`)
      .then(result => {
        if (!cancelled) setData(result)
      })
      .catch(err => {
        if (!cancelled) setError(err instanceof Error ? err.message : '搜索失败')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [query, session?.canRead])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const next = input.trim()
    setSearchParams(next ? { q: next } : {}, { replace: true })
  }

  const clear = () => {
    setInput('')
    setSearchParams({}, { replace: true })
  }

  return (
    <div className="page search-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">
            <Sparkles size={14} />
            SEARCH
          </span>
          <h1>全文搜索</h1>
          <p>搜索录音标题与每一句转写文字。命中的句子可以直接跳到录音时间点。</p>
        </div>
      </header>

      <form className="search-hero" onSubmit={submit} role="search">
        <Search size={22} />
        <input
          value={input}
          onChange={event => setInput(event.target.value)}
          placeholder="搜索一个词、一句话、一个人名…"
          maxLength={100}
          autoFocus
          aria-label="搜索录音与转写"
        />
        {input && (
          <button type="button" className="icon-button" onClick={clear} aria-label="清除搜索">
            <X size={18} />
          </button>
        )}
        <button type="submit" className="button button--primary">
          搜索
        </button>
      </form>

      {!query ? (
        <div className="search-idle">
          <span className="search-idle__icon">
            <Search size={28} />
          </span>
          <h2>从一句话里，找回一段声音</h2>
          <p>输入任意关键词。标题、转写正文与时间点会一起被检索。</p>
          <div className="suggestion-row">
            {SUGGESTIONS.map(word => (
              <button key={word} className="suggestion" onClick={() => setInput(word)}>
                {word}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="search-results">
          <div className="search-results__head">
            <div>
              <span className="eyebrow">RESULTS</span>
              <h2>
                “{query}” 的搜索结果
                {data && <small>{data.total} 段录音</small>}
              </h2>
            </div>
            {loading && <Spinner size={18} />}
          </div>

          {error && <div className="form-error">{error}</div>}

          {!loading && data && data.results.length === 0 && (
            <EmptyState
              icon={FileText}
              title="没有找到匹配的内容"
              description="试试更短的关键词，或换一个说法。搜索会匹配标题和转写正文。"
            />
          )}

          <div className="search-result-list">
            {data?.results.map(hit => (
              <article className="search-result" key={hit.recording.id}>
                <div className="search-result__head">
                  <div>
                    <div className="search-result__title-row">
                      <h3>
                        <Highlight text={hit.recording.title} term={query} />
                      </h3>
                      <StatusBadge status={hit.recording.status} compact />
                      {hit.titleMatch && <span className="match-badge">标题命中</span>}
                    </div>
                    <div className="search-result__meta">
                      <span>
                        <CalendarDays size={13} />
                        {formatDateLong(hit.recording.recordedDate)}
                      </span>
                      <span>
                        <Clock3 size={13} />
                        {formatDuration(hit.recording.durationMs)}
                      </span>
                      {hit.recording.groups.map(group => (
                        <GroupChip key={group.id} group={group} small />
                      ))}
                    </div>
                  </div>
                  <Link to={`/recordings/${hit.recording.id}`} className="button button--ghost button--small">
                    打开录音
                    <ArrowUpRight size={14} />
                  </Link>
                </div>

                {hit.matches.length > 0 ? (
                  <div className="search-matches">
                    {hit.matches.map(match => (
                      <Link
                        key={match.id}
                        to={`/recordings/${hit.recording.id}?t=${match.startMs}`}
                        className="search-match"
                      >
                        <span className="search-match__time">{formatClock(match.startMs)}</span>
                        <span className="search-match__text">
                          <Highlight text={match.snippet} term={query} />
                        </span>
                        <ArrowUpRight size={14} />
                      </Link>
                    ))}
                  </div>
                ) : (
                  <Link to={`/recordings/${hit.recording.id}`} className="search-title-only">
                    标题命中，打开录音查看转写
                  </Link>
                )}
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
