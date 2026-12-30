export function mergeMessages(current, incoming, deleted) {
  const byId = new Map()
  for (const message of [...current, ...incoming]) {
    if (!deleted.has(message._id)) byId.set(message._id, message)
  }
  return [...byId.values()].sort((left, right) =>
    Date.parse(left.createdAt) - Date.parse(right.createdAt) || left._id.localeCompare(right._id))
}

export function isAccessError(error) {
  return [401, 403].includes(error.response?.status) ||
    error.response?.data?.error?.code === 'GROUP_NOT_FOUND'
}

// Both HTTP writes and Socket.IO broadcasts can deliver the same change.
// A deletion can also arrive before the page containing the message.
export function watchChat({ socket, groupId, getMessages, update }) {
  let controller
  let disposed = false
  let state = { status: 'connecting', messages: [] }
  const deleted = new Set()

  function publish(changes) {
    if (disposed) return
    state = { ...state, ...changes }
    update(state)
  }

  function stop(status) {
    controller?.abort()
    publish({ status, messages: [], hasMore: false, loadingMore: false, error: '' })
    if (status === 'denied' || status === 'failed') socket.disconnect()
  }

  function insert(message) {
    if (!controller || controller.signal.aborted) return
    publish({ messages: mergeMessages(state.messages, [message], deleted) })
  }

  function remove(messageId) {
    if (!controller || controller.signal.aborted) return
    deleted.add(messageId)
    const messages = state.messages.filter(item => item._id !== messageId)
    publish({ messages })
    if (!messages.length && state.hasMore && !state.loadingMore) void history(false)
  }

  async function history(older) {
    if (older && (!state.hasMore || state.loadingMore || state.status !== 'ready')) return
    const { signal } = controller
    const cursor = older ? (deleted.has(state.nextCursor) ? state.messages[0]?._id : state.nextCursor) : undefined
    publish({ loadingMore: older, error: '' })
    try {
      const page = await getMessages(groupId, cursor, signal)
      if (signal.aborted) return
      const messages = mergeMessages(state.messages, page.messages, deleted)
      publish({ status: 'ready', loadingMore: false, messages, hasMore: page.hasMore, nextCursor: page.nextCursor })
    } catch (err) {
      if (signal.aborted) return
      if (isAccessError(err)) return stop('denied')
      if (!older) return stop('failed')
      if (err.response?.data?.error?.code === 'INVALID_CURSOR') {
        // A deleted cursor cannot be used to resume the conversation.
        publish({ messages: [], status: 'connecting', hasMore: false })
        return history(false)
      }
      publish({ loadingMore: false, error: 'Could not load older messages. Please try again.' })
    }
  }

  socket.on('connect', () => {
    controller?.abort()
    controller = new AbortController()
    const { signal } = controller
    deleted.clear()
    publish({ status: 'connecting', messages: [], hasMore: false })
    socket.timeout(8000).emit('group:join', { groupId }, (error, result) => {
      if (signal.aborted) return
      if (['NOT_GROUP_MEMBER', 'GROUP_NOT_FOUND'].includes(result?.error?.code)) return stop('denied')
      if (error || !result?.success) return stop('failed')
      void history(false)
    })
  })
  socket.on('message:new', event => {
    if (event.groupId === groupId) insert(event.message)
  })
  socket.on('message:deleted', event => {
    if (event.groupId === groupId) remove(event.messageId)
  })
  socket.on('group:access-lost', event => {
    if (event.groupId === groupId) stop('denied')
  })
  socket.on('connect_error', () => stop(socket.active ? 'reconnecting' : 'failed'))
  socket.on('disconnect', reason => {
    if (reason !== 'io client disconnect') stop(socket.active ? 'reconnecting' : 'failed')
  })
  const failed = () => stop('failed')
  socket.io.on('reconnect_failed', failed)
  socket.connect()
  return {
    insert, remove, denied: () => stop('denied'), loadMore: () => history(true),
    close() {
      disposed = true
      controller?.abort()
      socket.io.off('reconnect_failed', failed)
      socket.removeAllListeners()
      socket.disconnect()
    },
  }
}
