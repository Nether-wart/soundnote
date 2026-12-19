import { DatabaseSync } from 'node:sqlite'
import { config } from './config.js'

export const db = new DatabaseSync(config.dbPath)

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

  CREATE TABLE IF NOT EXISTS settings (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    privacy_mode TEXT NOT NULL DEFAULT 'private'
      CHECK (privacy_mode IN ('private', 'public_read', 'public')),
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS connectors (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    method TEXT NOT NULL DEFAULT 'POST',
    auth_type TEXT NOT NULL DEFAULT 'none'
      CHECK (auth_type IN ('none', 'bearer', 'header')),
    auth_header TEXT,
    auth_token TEXT,
    streaming INTEGER NOT NULL DEFAULT 0,
    max_concurrency INTEGER NOT NULL DEFAULT 1,
    recommended_concurrency INTEGER NOT NULL DEFAULT 1,
    language TEXT,
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_connectors_user ON connectors(user_id);

  CREATE TABLE IF NOT EXISTS recordings (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    original_name TEXT,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    duration_ms INTEGER NOT NULL DEFAULT 0,
    recorded_at TEXT NOT NULL,
    recorded_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'untranscribed'
      CHECK (status IN ('untranscribed', 'queued', 'processing', 'completed', 'failed')),
    error TEXT,
    language TEXT,
    connector_id TEXT REFERENCES connectors(id) ON DELETE SET NULL,
    transcribed_at TEXT,
    starred INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_recordings_user_date ON recordings(user_id, recorded_date);
  CREATE INDEX IF NOT EXISTS idx_recordings_user_created ON recordings(user_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS transcript_segments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recording_id TEXT NOT NULL REFERENCES recordings(id) ON DELETE CASCADE,
    seq INTEGER NOT NULL,
    start_ms INTEGER NOT NULL,
    end_ms INTEGER NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_segments_recording ON transcript_segments(recording_id, seq);
  CREATE INDEX IF NOT EXISTS idx_segments_text ON transcript_segments(text);

  -- Draft segments of a running transcription job. They only become visible
  -- (and only replace the previous transcript) after the job succeeds.
  CREATE TABLE IF NOT EXISTS transcript_drafts (
    job_id TEXT NOT NULL,
    recording_id TEXT NOT NULL REFERENCES recordings(id) ON DELETE CASCADE,
    seq INTEGER NOT NULL,
    start_ms INTEGER NOT NULL,
    end_ms INTEGER NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (job_id, seq)
  );
  CREATE INDEX IF NOT EXISTS idx_drafts_recording ON transcript_drafts(recording_id);

  CREATE TABLE IF NOT EXISTS groups (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    color TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_groups_user ON groups(user_id);

  CREATE TABLE IF NOT EXISTS recording_groups (
    recording_id TEXT NOT NULL REFERENCES recordings(id) ON DELETE CASCADE,
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    PRIMARY KEY (recording_id, group_id)
  );
  CREATE INDEX IF NOT EXISTS idx_recording_groups_group ON recording_groups(group_id);

  CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    recording_id TEXT NOT NULL REFERENCES recordings(id) ON DELETE CASCADE,
    connector_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued'
      CHECK (status IN ('queued', 'running', 'done', 'failed')),
    error TEXT,
    created_at TEXT NOT NULL,
    started_at TEXT,
    finished_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status, created_at);
  CREATE INDEX IF NOT EXISTS idx_jobs_recording ON jobs(recording_id, created_at DESC);

  -- A tag belongs to one recording and targets the whole recording, a time
  -- range inside it, or one committed transcript sentence. At least one of
  -- title/comment must be non-empty (enforced by the API).
  CREATE TABLE IF NOT EXISTS tags (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recording_id TEXT NOT NULL REFERENCES recordings(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL DEFAULT 'recording'
      CHECK (target_type IN ('recording', 'range', 'segment')),
    start_ms INTEGER,
    end_ms INTEGER,
    segment_id INTEGER REFERENCES transcript_segments(id) ON DELETE CASCADE,
    title TEXT,
    comment TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (title IS NOT NULL OR comment IS NOT NULL)
  );
  CREATE INDEX IF NOT EXISTS idx_tags_user_recording ON tags(user_id, recording_id);
  CREATE INDEX IF NOT EXISTS idx_tags_recording ON tags(recording_id);
  CREATE INDEX IF NOT EXISTS idx_tags_segment ON tags(segment_id);
  CREATE INDEX IF NOT EXISTS idx_tags_title ON tags(title);
`)

// Existing databases were created before recordings gained the star flag.
const recordingColumns = db.prepare('PRAGMA table_info(recordings)').all()
if (!recordingColumns.some((column) => column.name === 'starred')) {
  db.exec('ALTER TABLE recordings ADD COLUMN starred INTEGER NOT NULL DEFAULT 0')
}
db.exec('CREATE INDEX IF NOT EXISTS idx_recordings_user_starred ON recordings(user_id, starred)')

// A previous process may have been interrupted while jobs were running.
db.prepare("UPDATE jobs SET status = 'queued', started_at = NULL WHERE status = 'running'").run()
db.prepare("UPDATE recordings SET status = 'queued', error = NULL WHERE status = 'processing'").run()
// Drafts belong to an interrupted run; the committed transcript is still intact,
// and the job will be re-queued and start from a clean draft.
db.prepare('DELETE FROM transcript_drafts').run()

export function transaction(fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
