export type PrivacyMode = 'private' | 'public_read' | 'public'

export interface SessionUser {
  id: string
  username: string
  createdAt: string
}

export interface SessionState {
  needsSetup: boolean
  authenticated: boolean
  user: SessionUser | null
  privacyMode: PrivacyMode
  canRead: boolean
  canWrite: boolean
}

export interface Group {
  id: string
  name: string
  color: string
  createdAt: string
  recordingCount: number
}

export interface Connector {
  id: string
  name: string
  url: string
  method: string
  authType: 'none' | 'bearer' | 'header'
  authHeader: string
  authTokenSet: boolean
  streaming: boolean
  maxConcurrency: number
  recommendedConcurrency: number
  language: string
  enabled: boolean
  createdAt: string
  updatedAt: string
  recordingCount?: number
  activeJobs?: number
}

export interface ConnectorInput {
  name: string
  url: string
  authType: 'none' | 'bearer' | 'header'
  authHeader: string
  authToken: string
  clearAuthToken?: boolean
  streaming: boolean
  maxConcurrency: number
  recommendedConcurrency: number
  language: string
  enabled: boolean
}

export type RecordingStatus = 'untranscribed' | 'queued' | 'processing' | 'completed' | 'failed'

export interface TranscriptSegment {
  id: number
  seq: number
  startMs: number
  endMs: number
  text: string
}

export interface RecordingBase {
  id: string
  title: string
  originalName: string
  mimeType: string
  sizeBytes: number
  durationMs: number
  recordedAt: string
  recordedDate: string
  createdAt: string
  updatedAt: string
  status: RecordingStatus
  error: string | null
  language: string
  transcribedAt: string | null
  audioUrl: string
}

export interface RecordingConnector {
  id: string
  name: string
  streaming: boolean
  maxConcurrency?: number
}

export interface RecordingSummary extends RecordingBase {
  connector: RecordingConnector | null
  groups: Group[]
  preview: TranscriptSegment[]
  segmentCount: number
}

export interface RecordingDetail extends RecordingBase {
  connector: RecordingConnector | null
  groups: Group[]
  segments: TranscriptSegment[]
  segmentCount: number
}

export interface RecordingListResponse {
  total: number
  items: RecordingSummary[]
}

export interface SearchMatch {
  id: number
  startMs: number
  endMs: number
  snippet: string
}

export interface SearchHit {
  recording: RecordingBase & {
    connector: RecordingConnector | null
    groups: Group[]
  }
  titleMatch: boolean
  matches: SearchMatch[]
}

export interface SearchResponse {
  query: string
  total: number
  /** True when more recordings matched than were returned. */
  limited?: boolean
  results: SearchHit[]
}

export interface Stats {
  totalRecordings: number
  totalDurationMs: number
  transcribedCount: number
  todayCount: number
  groupCount: number
  recentDays: { date: string; count: number }[]
}

export interface CalendarDay {
  date: string
  count: number
}

export interface SettingsInfo {
  privacyMode: PrivacyMode
  maxUploadMb: number
  app: string
  version: string
  node: string
}

export interface DiscoverResult {
  ok: boolean
  status: number
  name: string
  maxConcurrency: number
  recommendedConcurrency: number
  streaming: boolean
  language: string
}
