import { escapeLike, snippetAround } from '../utils.js'
import { baseRecording, groupsForRecordings } from '../services/recordings.js'

const RESULT_LIMIT = 60

export default async function searchRoutes(app, { db, access }) {
  app.get('/api/search', { preHandler: access.read }, async request => {
    const query = typeof request.query?.q === 'string' ? request.query.q.trim() : ''
    if (!query) return { query: '', total: 0, limited: false, results: [] }
    const term = query.slice(0, 100)
    const like = `%${escapeLike(term)}%`

    // Title hits rank above transcript hits, both newest first.
    const rows = db
      .prepare(`
        SELECT r.*, c.name AS connector_name, c.streaming AS connector_streaming
        FROM recordings r
        LEFT JOIN connectors c ON c.id = r.connector_id
        WHERE r.user_id = ?
          AND (
            r.title LIKE ? ESCAPE '\\'
            OR EXISTS (
              SELECT 1 FROM transcript_segments s
              WHERE s.recording_id = r.id AND s.text LIKE ? ESCAPE '\\'
            )
          )
        ORDER BY CASE WHEN r.title LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END, r.recorded_at DESC
        LIMIT ${RESULT_LIMIT}
      `)
      .all(request.ownerId, like, like, like)

    // `total` is the real number of matching recordings, not the truncated page size.
    const total = Number(
      db
        .prepare(`
          SELECT COUNT(*) AS count
          FROM recordings r
          WHERE r.user_id = ?
            AND (
              r.title LIKE ? ESCAPE '\\'
              OR EXISTS (
                SELECT 1 FROM transcript_segments s
                WHERE s.recording_id = r.id AND s.text LIKE ? ESCAPE '\\'
              )
            )
        `)
        .get(request.ownerId, like, like).count,
    )

    const groupsMap = groupsForRecordings(db, rows.map(row => row.id))
    const results = rows.map(row => {
      const titleMatch = row.title.toLowerCase().includes(term.toLowerCase())
      const segments = db
        .prepare(`
          SELECT id, seq, start_ms AS startMs, end_ms AS endMs, text
          FROM transcript_segments
          WHERE recording_id = ? AND text LIKE ? ESCAPE '\\'
          ORDER BY seq ASC
          LIMIT 5
        `)
        .all(row.id, like)
      return {
        recording: {
          ...baseRecording(row),
          connector: row.connector_id
            ? { id: row.connector_id, name: row.connector_name, streaming: Boolean(row.connector_streaming) }
            : null,
          groups: groupsMap.get(row.id) || [],
        },
        titleMatch,
        matches: segments.map(segment => ({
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
