import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ImagePlus, MessagesSquare, Send, Trash2, X } from 'lucide-react'
import { io } from 'socket.io-client'
import { useAuthStore } from '../auth/store/auth.store.js'
import { getGroupById } from '../groups/api/groups.api.js'
import { getGroupFromResponse, getGroupPermissions } from '../groups/group.utils.js'
import { deleteMessage, getMessages, sendMessage, uploadImage, validateImage } from './api/chat.api.js'
import { isAccessError, watchChat } from './chat.js'
import ChatImage, { Preview } from './ChatImage.jsx'
import '../groups/groups.css'
import './chat.css'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function Avatar({ name, src }) {
  const [failed, setFailed] = useState(false)
  const initials = name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()
  return <span className="member-avatar" aria-hidden="true">
    {src && !failed && /^(https?:\/\/|\/(?!\/))/.test(src)
      ? <img alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} src={src} /> : initials}
  </span>
}

function Chat({ groupId, viewerId, token }) {
  const [group, setGroup] = useState(null)
  const [chat, setChat] = useState({ status: 'connecting', messages: [] })
  const [attempt, setAttempt] = useState(0)
  const [text, setText] = useState('')
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [unread, setUnread] = useState(false)
  const connection = useRef(null)
  const upload = useRef(null)
  const log = useRef(null)
  const fileInput = useRef(null)
  const atBottom = useRef(true)
  const anchor = useRef(null)
  const ready = chat.status === 'ready'
  const last = chat.messages.at(-1)
  const denied = useCallback(() => connection.current?.denied(), [])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function connect() {
      setChat({ status: 'connecting', messages: [] })
      setError('')
      try {
        const details = getGroupFromResponse(await getGroupById(groupId))
        if (signal.aborted) return
        if (!getGroupPermissions(details, viewerId).isMember) {
          setChat({ status: 'denied', messages: [] })
          return
        }
        setGroup(details)
        const socket = io({
          path: '/social/socket.io', auth: { token }, autoConnect: false,
          forceNew: true, reconnectionAttempts: 6, reconnectionDelayMax: 8000,
        })
        connection.current = {
          ...watchChat({ socket, groupId, getMessages, update: setChat }), signal,
        }
      } catch (err) {
        if (!signal.aborted) setChat({ status: isAccessError(err) ? 'denied' : 'failed', messages: [] })
      }
    }
    void connect()
    return () => {
      controller.abort()
      connection.current?.close()
      connection.current = null
    }
  }, [attempt, groupId, token, viewerId])

  function scrollDown() {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
    atBottom.current = true
    setUnread(false)
  }

  useLayoutEffect(() => {
    if (!ready) {
      anchor.current = null
      atBottom.current = true
      return
    }
    if (atBottom.current || last?.senderId === viewerId) scrollDown()
    else setUnread(true)
  }, [ready, last?._id, last?.senderId, viewerId])

  useLayoutEffect(() => {
    if (!log.current || !anchor.current || chat.loadingMore) return
    const { height, top } = anchor.current
    log.current.scrollTop = top + log.current.scrollHeight - height
    anchor.current = null
  }, [chat.loadingMore, chat.messages])

  function loadMore() {
    anchor.current = { height: log.current.scrollHeight, top: log.current.scrollTop }
    connection.current.loadMore()
  }

  function attach(image) {
    const problem = image ? validateImage(image) : ''
    setError(problem)
    setFile(problem ? null : image)
    upload.current = null
  }

  async function send(event) {
    event.preventDefault()
    if (!ready || sending || (!text.trim() && !file)) return
    const session = connection.current
    setSending(true)
    setError('')
    try {
      if (file && !upload.current) upload.current = await uploadImage(groupId, file, session.signal)
      const message = await sendMessage(groupId, text.trim(), upload.current || undefined, session.signal)
      if (session.signal.aborted) return
      session.insert(message)
      setText('')
      attach(null)
    } catch (err) {
      if (session.signal.aborted) return
      if (isAccessError(err)) return denied()
      setError(err.response?.data?.message || (file ? 'Could not send the image. Check storage or remove it to send text.' : 'Message could not be sent. Try again.'))
    } finally {
      setSending(false)
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this message for everyone?')) return
    const session = connection.current
    setDeleting(id)
    setError('')
    try {
      await deleteMessage(id, session.signal)
      session.remove(id)
    } catch (err) {
      if (session.signal.aborted) return
      if (isAccessError(err)) return denied()
      if (err.response?.status === 404) session.remove(id)
      else setError('Could not delete this message. Try again.')
    } finally {
      setDeleting(null)
    }
  }

  const members = new Map(group?.members.map(member => [String(member.userId), member]))
  const status = {
    connecting: 'Checking group access and loading messages…',
    reconnecting: 'Connection lost. Reconnecting…',
    denied: 'This conversation is only available to current group members.',
    failed: 'Could not connect to the conversation.',
  }[chat.status]

  return <div className="groups-app">
    <div className="detail-main chat-main">
      <div className="detail-kicker">
        <Link to={'/groups/' + encodeURIComponent(groupId)}><ArrowLeft size={15} /> Group details</Link>
        <span>GROUP CHAT</span>
      </div>
      <section className="chat-panel" aria-label="Group chat">
        <header>
          <span className="chat-icon"><MessagesSquare size={22} /></span>
          <div><h1>{group?.name || 'Group chat'}</h1>
            {ready && <p>{members.size} {members.size === 1 ? 'member' : 'members'} · Members only</p>}
          </div>
          {ready && <span className="chat-online"><i /> Connected</span>}
        </header>
        {!ready ? <div className="chat-state" role="status">
          <p>{status}</p>
          {['failed', 'reconnecting'].includes(chat.status) &&
            <button type="button" className="button button-primary" onClick={() => setAttempt(n => n + 1)}>Retry</button>}
        </div> : <>
          <div ref={log} className="chat-log" role="log" aria-label="Messages" tabIndex={0}
            onScroll={event => {
              const el = event.currentTarget
              atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60
              if (atBottom.current) setUnread(false)
            }}>
            {chat.hasMore && <button type="button" className="chat-older" onClick={loadMore} disabled={chat.loadingMore}>
              {chat.loadingMore ? 'Loading…' : 'Load older messages'}
            </button>}
            {chat.error && <p role="alert">{chat.error}</p>}
            {!chat.messages.length && <div className="chat-state"><MessagesSquare size={32} />
              <h2>Start the conversation</h2><p>Share a plan, a photo or a quick hello with your group.</p></div>}
            {chat.messages.map(message => {
              const mine = message.senderId === viewerId
              const sender = members.get(message.senderId)
              const name = sender?.name || (mine ? 'You' : 'Member ' + message.senderId.slice(-6))
              return <article key={message._id} className={'chat-row' + (mine ? ' mine' : '')}>
                <Avatar name={name} src={sender?.profileImage} />
                <div className="chat-bubble">
                  <div className="chat-meta"><strong>{name}</strong>
                    <time dateTime={message.createdAt}>{dateFormat.format(new Date(message.createdAt))}</time>
                    {mine && <button type="button" aria-label="Delete message" disabled={!!deleting}
                      onClick={() => remove(message._id)}><Trash2 size={15} /></button>}
                  </div>
                  {message.mediaId && <ChatImage id={message.mediaId} denied={denied} />}
                  {message.content && <p>{message.content}</p>}
                </div>
              </article>
            })}
          </div>
          {unread && <button className="chat-latest" type="button" onClick={scrollDown}>New messages ↓</button>}
        </>}
        {chat.status !== 'denied' && <form className="chat-compose" onSubmit={send}>
          {error && <p role="alert">{error}</p>}
          {file && <div className="chat-file">
            <Preview file={file} alt="Attachment preview" /><span>{file.name}</span>
            <button type="button" disabled={sending} aria-label="Remove attachment" onClick={() => attach(null)}><X size={18} /></button>
          </div>}
          <div className="chat-controls">
            <input id="chat-file" ref={fileInput} hidden type="file" accept="image/jpeg,image/png,image/webp" disabled={sending || !ready}
              onChange={event => { attach(event.target.files[0]); event.target.value = '' }} />
            <button type="button" aria-label="Attach image" title="JPEG, PNG or WebP up to 10 MB"
              disabled={sending || !ready} onClick={() => fileInput.current.click()}><ImagePlus size={22} /></button>
            <textarea rows={2} aria-label="Message" placeholder="Write a message…" value={text} disabled={sending || !ready}
              onChange={event => setText(event.target.value)} onKeyDown={event => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  event.currentTarget.form.requestSubmit()
                }
              }} />
            <button type="submit" className="button button-primary" aria-label="Send message"
              disabled={!ready || sending || (!text.trim() && !file)}>
              <Send size={18} /><span>{sending ? 'Sending…' : 'Send'}</span>
            </button>
          </div>
        </form>}
      </section>
    </div>
  </div>
}

export default function GroupChatPage() {
  const { groupId } = useParams()
  const token = useAuthStore(state => state.accessToken)
  const user = useAuthStore(state => state.user)
  const viewerId = user?._id ?? user?.id ?? user?.userId
  return <Chat key={groupId + '-' + viewerId} groupId={groupId.toLowerCase()} viewerId={viewerId} token={token} />
}
