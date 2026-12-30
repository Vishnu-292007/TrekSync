import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { setImmediate } from 'node:timers/promises'
import { watchChat } from './chat.js'
import { uploadImage, validateImage } from './api/chat.api.js'
import api from '../../lib/axios.js'

const message = id => ({ _id: id, createdAt: '2026-05-01T11:00:00Z' })
function fixture(t, getMessages) {
  const socket = new EventEmitter()
  socket.io = new EventEmitter()
  socket.timeout = () => socket
  socket.connect = () => socket.emit('connect')
  socket.disconnect = () => {}
  socket.on('group:join', (_, ack) => ack(null, { success: true }))
  let state
  const chat = watchChat({ groupId: 'g', socket, getMessages, update: next => { state = next } })
  t.after(chat.close)
  return { chat, socket, snapshot: () => state }
}

test('chat merges overlapping history, HTTP echoes and socket events, even when deletion wins the race', async t => {
  const first = Promise.withResolvers()
  const { socket, chat, snapshot } = fixture(t, (_, cursor) => {
    if (!cursor) return first.promise
    assert.equal(cursor, 'b')
    return { messages: [message('a'), message('b')], hasMore: false }
  })
  socket.emit('message:new', { groupId: 'wrong', message: message('x') })
  socket.emit('message:new', { groupId: 'g', message: message('d') })
  socket.emit('message:deleted', { groupId: 'g', messageId: 'c' })
  first.resolve({ messages: [message('b'), message('c')], hasMore: true, nextCursor: 'b' })
  await setImmediate()
  chat.insert(message('d'))
  await chat.loadMore()
  assert.deepEqual(snapshot().messages.map(item => item._id), ['a', 'b', 'd'])
  assert.equal(snapshot().hasMore, false)
  socket.emit('group:access-lost', { groupId: 'g' })
  assert.equal(snapshot().status, 'denied')
  assert.deepEqual(snapshot().messages, [])
})

test('reconnect rejoins and replaces stale history, late responses are ignored', async t => {
  const old = Promise.withResolvers()
  const pages = [old.promise, { messages: [message('new')] }]
  const { socket, snapshot } = fixture(t, () => pages.shift())
  socket.active = true
  socket.emit('disconnect', 'transport close')
  assert.equal(snapshot().status, 'reconnecting')
  socket.connect()
  old.resolve({ messages: [message('stale')] })
  await setImmediate()
  assert.deepEqual(snapshot().messages, [message('new')])
})

test('image upload uses the signed PUT without the user session, then completes through APISIX', async t => {
  const calls = []
  t.mock.method(api, 'post', async (path, body) => {
    calls.push([path, body])
    return { data: { data: { mediaId: 'id', uploadUrl: 'https://storage.example/put' } } }
  })
  const file = new File(['bytes'], 'lake.png', { type: 'image/png' })
  assert.equal(validateImage(file), '')
  assert.ok(validateImage({ type: 'text/plain', size: 5 }))
  assert.ok(validateImage({ type: 'image/jpeg', size: 11 * 1024 * 1024 }))
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://storage.example/put')
    assert.equal(options.method, 'PUT')
    assert.equal(options.credentials, 'omit')
    assert.deepEqual(options.headers, { 'Content-Type': file.type })
    assert.equal(options.body, file)
    return new Response()
  })
  assert.equal(await uploadImage('g', file, new AbortController().signal), 'id')
  assert.equal(calls[0][0], '/api/v1/social/groups/g/media/upload-url')
  assert.deepEqual(calls[1], ['/api/v1/social/groups/g/media/complete', { mediaId: 'id' }])
})
