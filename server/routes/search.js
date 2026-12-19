import { HttpError, escapeLike, isDateString, parseInteger, snippetAround } from '../utils.js'
import { STARRED_GROUP_ID, baseRecording, groupsForRecordings } from '../services/recordings.js'
import { tagsForRecordings } from '../services/tags.js'

const RESULT_LIMIT = 60
const MAX_TAG_TITLE_FILTER = 80

function firstQueryString(query, keys) {
  for (const key of keys) {
    const value = query?.[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

function parseDateFilter(value, field) {
  if (!value) return undefined
  if (!isDateString(value)) {
    throw new HttpError(400, `${field} 格式应为 YYYY-MM-DD`, 'INVALID_DATE')
  }
  return value
}

function parseBooleanFilter(value, field) {
  if (value === undefined || value === '') return undefined
  if (value === true || value === 'true' || value === '1') return true
  if (value === false || value === 'false' || value === '0') return false
  throw new HttpError(400, `${field} 必须是 true 或 false`, 'INVALID_INPUT')
}

function parseDurationFilter(query, keys, field) {
  const raw = firstQueryString(query, keys)
  if (!raw) return undefined
  return parseInteger(raw, field, { min: 0, max: Number.MAX_SAFE_INTEGER })
}

export default async function searchRoutes(app, { db, access }) {
  app.get('/api/search', { preHandler: access.read }, async request => {
    const query = request.query || {}
    const rawQuery = typeof query.q === 'string' ? query.q.trim() : ''
    const term = rawQuery.slice(0, 100)
    const like = `%${escapeLike(term)}%`

    const tagTitle = firstQueryString(query, ['tagTitle', 'tag'])
    if (tagTitle.length > MAX_TAG_TITLE_FILTER) {
      throw new HttpError(400, `tagTitle 不能超过 ${MAX_TAG_TITLE_FILTER} 个字符`, 'INVALID_INPUT')
    }
    const groupId = firstQueryString(query, ['groupId'])
    const date = parseDateFilter(firstQueryString(query, ['date']), 'date')
    const dateFrom = parseDateFilter(firstQueryString(query, ['dateFrom', 'from']), 'dateFrom')
    const dateTo = parseDateFilter(firstQueryString(query, ['dateTo', 'to']), 'dateTo')
    if (dateFrom && dateTo && dateFrom > dateTo) {
      throw new HttpError(400, 'dateFrom 不能晚于 dateTo', 'INVALID_RANGE')
    }
    const minDurationMs = parseDurationFilter(query, ['minDurationMs'], 'minDurationMs')
    const maxDurationMs = parseDurationFilter(query, ['maxDurationMs'], 'maxDurationMs')
    if (minDurationMs !== undefined && maxDurationMs !== undefined && minDurationMs > maxDurationMs) {
      throw new HttpError(400, 'minDurationMs 不能大于 maxDurationMs', 'INVALID_RANGE')
    }
    const starred = parseBooleanFilter(query.starred, 'starred')

    const hasFilters = Boolean(
      tagTitle ||
        groupId ||
        date ||
        dateFrom ||
        dateTo ||
        minDurationMs !== undefined ||
        maxDurationMs !== undefined ||
        starred !== undefined,
    )
    if (!term && !hasFilters) {
      return { query: '', total: 0, limited: false, results: [] }
    }

    const conditions = ['r.user_id = ?']
    const params = [request.ownerId]
    if (date) {
      conditions.push('r.recorded_date = ?')
      params.push(date)
    }
    if (dateFrom) {
      conditions.push('r.recorded_date >= ?')
      params.push(dateFrom)
    }
    if (dateTo) {
      conditions.push('r.recorded_date <= ?')
      params.push(dateTo)
    }
    if (groupId === STARRED_GROUP_ID) {
      conditions.push('r.starred = 1')
    } else if (groupId) {
      conditions.push(
        'EXISTS (SELECT 1 FROM recording_groups rg WHERE rg.recording_id = r.id AND rg.group_id = ?)',
      )
      params.push(groupId)
    }
    if (minDurationMs !== undefined) {
      conditions.push('r.duration_ms >= ?')
      params.push(minDurationMs)
    }
    if (maxDurationMs !== undefined) {
      conditions.push('r.duration_ms <= ?')
      params.push(maxDurationMs)
    }
    if (starred !== undefined) {
      conditions.push('r.starred = ?')
      params.push(starred ? 1 : 0)
    }
    if (tagTitle) {
      conditions.push(
        'EXISTS (SELECT 1 FROM tags t WHERE t.recording_id = r.id AND t.title = ?)',
      )
      params.push(tagTitle)
    }

    if (term) {
      // Title / transcript / tag comment match by substring; tag titles only
      // count as a hit when the whole title equals the search term.
      conditions.push(`(
        r.title LIKE ? ESCAPE '\\'
        OR EXISTS (
          SELECT 1 FROM transcript_segments s
          WHERE s.recording_id = r.id AND s.text LIKE ? ESCAPE '\\'
        )
        OR EXISTS (
          SELECT 1 FROM tags t
          WHERE t.recording_id = r.id AND t.comment LIKE ? ESCAPE '\\'
        )
        OR EXISTS (
          SELECT 1 FROM tags t
          WHERE t.recording_id = r.id AND t.title = ?
        )
      )`)
      params.push(like, like, like, term)
    }

    const whereSql = conditions.join(' AND ')
    const total = Number(
      db.prepare(`SELECT COUNT(*) AS count FROM recordings r WHERE ${whereSql}`).get(...params).count,
    )

    const orderParams = []
    let orderSql = 'r.recorded_at DESC'
    if (term) {
      orderSql = `CASE
        WHEN r.title LIKE ? ESCAPE '\\' THEN 0
        WHEN EXISTS (SELECT 1 FROM tags t WHERE t.recording_id = r.id AND t.title = ?) THEN 1
        ELSE 2
      END, r.recorded_at DESC`
      orderParams.push(like, term)
    }

    const rows = db
      .prepare(`
        SELECT r.*, c.name AS connector_name, c.streaming AS connector_streaming
        FROM recordings r
        LEFT JOIN connectors c ON c.id = r.connector_id
        WHERE ${whereSql}
        ORDER BY ${orderSql}
        LIMIT ${RESULT_LIMIT}
      `)
      .all(...params, ...orderParams)

    const ids = rows.map((row) => row.id)
    const groupsMap = groupsForRecordings(db, ids)
    const tagsMap = tagsForRecordings(db, ids)
    const termLower = term.toLowerCase()
    const segmentMatchesStmt = db.prepare(`
      SELECT id, seq, start_ms AS startMs, end_ms AS endMs, text
      FROM transcript_segments
      WHERE recording_id = ? AND text LIKE ? ESCAPE '\\'
      ORDER BY seq ASC
      LIMIT 5
    `)

    const results = rows.map((row) => {
      const tags = tagsMap.get(row.id) || []
      const tagMatches = term
        ? tags.flatMap((tag) => {
            const titleMatch = Boolean(tag.title) && tag.title === term
            const commentMatch = Boolean(tag.comment) && tag.comment.toLowerCase().includes(termLower)
            if (!titleMatch && !commentMatch) return []
            return [
              {
                ...tag,
                titleMatch,
                commentMatch,
                snippet: commentMatch ? snippetAround(tag.comment, term) : null,
              },
            ]
          })
        : []
      const segments = term ? segmentMatchesStmt.all(row.id, like) : []
      return {
        recording: {
          ...baseRecording(row),
          connector: row.connector_id
            ? {
                id: row.connector_id,
                name: row.connector_name,
                streaming: Boolean(row.connector_streaming),
              }
            : null,
          groups: groupsMap.get(row.id) || [],
          tags,
        },
        titleMatch: term ? row.title.toLowerCase().includes(termLower) : false,
        tagTitleMatch: tagMatches.some((tag) => tag.titleMatch),
        tagCommentMatch: tagMatches.some((tag) => tag.commentMatch),
        tagMatches,
        matches: segments.map((segment) => ({
          id: Number(segment.id),
          startMs: Number(segment.startMs),
          endMs: Number(segment.endMs),
          snippet: snippetAround(segment.text, term),
        })),
      }
    })

    return { query: term, total, limited: total > results.length, results }
  })
}
