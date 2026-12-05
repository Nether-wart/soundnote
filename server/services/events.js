export function createEventHub() {
  const channels = new Map()

  function subscribe(recordingId, response) {
    if (!channels.has(recordingId)) channels.set(recordingId, new Set())
    const set = channels.get(recordingId)
    set.add(response)
    return () => {
      set.delete(response)
      if (set.size === 0) channels.delete(recordingId)
    }
  }

  function publish(recordingId, event, data) {
    const set = channels.get(recordingId)
    if (!set || set.size === 0) return
    const payload = `event: ${event}\ndata: ${JSON.stringify({ type: event, ...data })}\n\n`
    for (const response of [...set]) {
      try {
        response.write(payload)
      } catch {
        set.delete(response)
      }
    }
  }

  function connectionCount(recordingId) {
    return channels.get(recordingId)?.size || 0
  }

  return { subscribe, publish, connectionCount }
}
