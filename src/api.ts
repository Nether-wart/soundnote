export class ApiError extends Error {
  status: number
  code: string
  details: Record<string, unknown> | null

  constructor(message: string, status = 0, code = 'NETWORK_ERROR', details: Record<string, unknown> | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  let response: Response
  try {
    response = await fetch(path, {
      ...init,
      headers,
      credentials: 'same-origin',
    })
  } catch {
    throw new ApiError('无法连接到服务器，请确认服务已启动', 0, 'NETWORK_ERROR')
  }

  if (response.status === 401) {
    window.dispatchEvent(new CustomEvent('soundnote:unauthorized'))
  }

  if (!response.ok) {
    let payload: any = null
    try {
      payload = await response.json()
    } catch {
      // Ignore non-JSON errors.
    }
    const message = payload?.error?.message || `请求失败（HTTP ${response.status}）`
    throw new ApiError(message, response.status, payload?.error?.code || 'HTTP_ERROR', payload?.error?.details || null)
  }

  if (response.status === 204) return undefined as T
  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) return (await response.text()) as T
  return (await response.json()) as T
}

export const api = {
  get<T>(path: string) {
    return request<T>(path)
  },
  post<T>(path: string, body?: unknown) {
    return request<T>(path, {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  },
  patch<T>(path: string, body?: unknown) {
    return request<T>(path, {
      method: 'PATCH',
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  },
  delete<T = void>(path: string) {
    return request<T>(path, { method: 'DELETE' })
  },
  upload<T>(path: string, formData: FormData) {
    return request<T>(path, { method: 'POST', body: formData })
  },
}

export function qs(params: Record<string, string | number | undefined | null>) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  }
  const result = search.toString()
  return result ? `?${result}` : ''
}
