import { Button, Input, Text, makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import {
  ArrowUpRightRegular,
  CalendarLtrRegular,
  ClockRegular,
  DismissRegular,
  DocumentTextRegular,
  SearchRegular,
} from '@fluentui/react-icons'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { StatusBadge } from '../components/StatusBadge'
import { Highlight } from '../components/Text'
import { EmptyState, GroupChip, Page, PageHeader, Spinner } from '../components/ui'
import { useSession } from '../context/SessionContext'
import { formatClock, formatDateLong, formatDuration } from '../lib/format'
import type { SearchResponse } from '../types'

const SUGGESTIONS = ['会议', '灵感', '课堂', '待办', '这个', '声音']

const useStyles = makeStyles({
  hero: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '10px',
    rowGap: '8px',
    paddingTop: '10px',
    paddingBottom: '10px',
    paddingLeft: '12px',
    paddingRight: '12px',
    backgroundColor: tokens.colorNeutralBackground3,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusXLarge,
    boxShadow: tokens.shadow4,
    flexWrap: 'wrap',
  },
  heroInput: {
    flexGrow: 1,
    minWidth: '200px',
  },
  results: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '14px',
  },
  resultsHead: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    columnGap: '16px',
    rowGap: '8px',
    flexWrap: 'wrap',
  },
  resultsTitle: {
    margin: 0,
    marginTop: '4px',
    fontSize: '20px',
    lineHeight: '28px',
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  resultsCount: {
    marginLeft: '8px',
    fontSize: tokens.fontSizeBase200,
    fontWeight: tokens.fontWeightRegular,
    color: tokens.colorNeutralForeground3,
  },
  resultCard: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '12px',
    padding: '16px',
    backgroundColor: tokens.colorNeutralBackground3,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusXLarge,
    transitionProperty: 'border-color',
    transitionDuration: '0.14s',
    ':hover': {
      border: `1px solid ${tokens.colorNeutralStroke1}`,
    },
  },
  resultHead: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    columnGap: '16px',
    rowGap: '10px',
    flexWrap: 'wrap',
  },
  titleRow: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '8px',
    rowGap: '6px',
    flexWrap: 'wrap',
  },
  resultTitle: {
    margin: 0,
    fontSize: tokens.fontSizeBase400,
    lineHeight: tokens.lineHeightBase400,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  matchBadge: {
    fontSize: '10px',
    lineHeight: '14px',
    paddingTop: '1px',
    paddingBottom: '1px',
    paddingLeft: '7px',
    paddingRight: '7px',
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorBrandBackground2,
    borderRadius: tokens.borderRadiusCircular,
  },
  meta: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '12px',
    rowGap: '6px',
    flexWrap: 'wrap',
    marginTop: '6px',
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  metaItem: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: '5px',
    fontVariantNumeric: 'tabular-nums',
  },
  matches: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: '2px',
  },
  matchLink: {
    display: 'grid',
    gridTemplateColumns: '58px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: '10px',
    paddingTop: '8px',
    paddingBottom: '8px',
    paddingLeft: '10px',
    paddingRight: '10px',
    color: tokens.colorNeutralForeground2,
    borderRadius: tokens.borderRadiusMedium,
    ':hover': {
      color: tokens.colorNeutralForeground1,
      backgroundColor: tokens.colorSubtleBackgroundHover,
    },
    ':focus-visible': {
      outline: `2px solid ${tokens.colorBrandStroke1}`,
      outlineOffset: '1px',
    },
  },
  matchTime: {
    fontSize: '12px',
    fontWeight: tokens.fontWeightSemibold,
    fontVariantNumeric: 'tabular-nums',
    color: tokens.colorBrandForeground1,
  },
  matchText: {
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase300,
    overflow: 'hidden',
  },
  matchArrow: {
    fontSize: '14px',
    color: tokens.colorNeutralForeground4,
  },
  titleOnly: {
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorBrandForeground1,
    ':hover': {
      textDecoration: 'underline',
    },
  },
  idle: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    rowGap: '10px',
    paddingTop: '56px',
    paddingBottom: '56px',
  },
  idleIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '56px',
    height: '56px',
    fontSize: '26px',
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorBrandBackground2,
    borderRadius: tokens.borderRadiusCircular,
  },
  idleTitle: {
    margin: 0,
    fontSize: tokens.fontSizeBase500,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  idleText: {
    margin: 0,
    maxWidth: '44ch',
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
  suggestions: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: '8px',
    rowGap: '8px',
    marginTop: '8px',
  },
})

export function SearchPage() {
  const styles = useStyles()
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
    <Page>
      <PageHeader
        eyebrow="SEARCH"
        title="全文搜索"
        description="搜索录音标题与每一句转写文字。命中的句子可以直接跳到录音时间点。"
      />

      <form className={styles.hero} onSubmit={submit} role="search">
        <Input
          className={styles.heroInput}
          value={input}
          onChange={event => setInput(event.target.value)}
          placeholder="搜索一个词、一句话、一个人名…"
          maxLength={100}
          autoFocus
          aria-label="搜索录音与转写"
          contentBefore={<SearchRegular />}
          contentAfter={
            input ? (
              <Button
                type="button"
                appearance="transparent"
                size="small"
                aria-label="清除搜索"
                icon={<DismissRegular />}
                onClick={clear}
              />
            ) : undefined
          }
        />
        <Button type="submit" appearance="primary" icon={<SearchRegular />}>
          搜索
        </Button>
      </form>

      {!query ? (
        <div className={styles.idle}>
          <span className={styles.idleIcon}>
            <SearchRegular />
          </span>
          <h2 className={styles.idleTitle}>从一句话里，找回一段声音</h2>
          <p className={styles.idleText}>输入任意关键词。标题、转写正文与时间点会一起被检索。</p>
          <div className={styles.suggestions}>
            {SUGGESTIONS.map(word => (
              <Button key={word} size="small" appearance="outline" shape="circular" onClick={() => setInput(word)}>
                {word}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div className={styles.results}>
          <div className={styles.resultsHead}>
            <div>
              <Text size={100} weight="semibold" style={{ letterSpacing: '0.16em', color: tokens.colorBrandForeground1 }}>
                RESULTS
              </Text>
              <h2 className={styles.resultsTitle}>
                “{query}” 的搜索结果
                {data && <span className={styles.resultsCount}>{data.total} 段录音</span>}
              </h2>
            </div>
            {loading && <Spinner size={18} />}
          </div>

          {error && <Text style={{ color: tokens.colorStatusDangerForeground1 }}>{error}</Text>}

          {!loading && data && data.results.length === 0 && (
            <EmptyState
              icon={<DocumentTextRegular />}
              title="没有找到匹配的内容"
              description="试试更短的关键词，或换一个说法。搜索会匹配标题和转写正文。"
            />
          )}

          {data?.limited && (
            <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>
              共 {data.total} 段匹配，仅显示前 {data.results.length} 段，可使用更精确的关键词缩小范围。
            </Text>
          )}

          {data?.results.map(hit => (
            <article className={styles.resultCard} key={hit.recording.id}>
              <div className={styles.resultHead}>
                <div>
                  <div className={styles.titleRow}>
                    <h3 className={styles.resultTitle}>
                      <Highlight text={hit.recording.title} term={query} />
                    </h3>
                    <StatusBadge status={hit.recording.status} compact />
                    {hit.titleMatch && <span className={styles.matchBadge}>标题命中</span>}
                  </div>
                  <div className={styles.meta}>
                    <span className={styles.metaItem}>
                      <CalendarLtrRegular />
                      {formatDateLong(hit.recording.recordedDate)}
                    </span>
                    <span className={styles.metaItem}>
                      <ClockRegular />
                      {formatDuration(hit.recording.durationMs)}
                    </span>
                    {hit.recording.groups.map(group => (
                      <GroupChip key={group.id} group={group} small />
                    ))}
                  </div>
                </div>
                <Link to={`/recordings/${hit.recording.id}`}>
                  <Button appearance="secondary" size="small" icon={<ArrowUpRightRegular />}>
                    打开录音
                  </Button>
                </Link>
              </div>

              {hit.matches.length > 0 ? (
                <div className={styles.matches}>
                  {hit.matches.map(match => (
                    <Link
                      key={match.id}
                      to={`/recordings/${hit.recording.id}?t=${match.startMs}`}
                      className={styles.matchLink}
                    >
                      <span className={styles.matchTime}>{formatClock(match.startMs)}</span>
                      <span className={styles.matchText}>
                        <Highlight text={match.snippet} term={query} />
                      </span>
                      <span className={styles.matchArrow}>
                        <ArrowUpRightRegular />
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <Link to={`/recordings/${hit.recording.id}`} className={styles.titleOnly}>
                  标题命中，打开录音查看转写
                </Link>
              )}
            </article>
          ))}
        </div>
      )}
    </Page>
  )
}
