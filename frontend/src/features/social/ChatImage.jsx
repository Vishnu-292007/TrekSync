import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { getMedia, readImage } from './api/chat.api.js'
import { isAccessError } from './chat.js'

export function Preview({ file, alt }) {
  const ref = useRef(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    ref.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return <img ref={ref} alt={alt} />
}

export default function ChatImage({ id, denied }) {
  const [image, setImage] = useState(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    Promise.all([getMedia(id, signal), readImage(id, true, signal)])
      .then(([info, blob]) => {
        if (!signal.aborted) setImage({ name: info.originalName, blob, signal })
      }).catch(err => {
        if (signal.aborted) return
        if (isAccessError(err)) return denied()
        setError('Image unavailable.')
      })
    return () => controller.abort()
  }, [id, retry, denied])

  async function download() {
    setSaving(true)
    setError('')
    try {
      const blob = await readImage(id, false, image.signal)
      if (image.signal.aborted) return
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = image.name
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    } catch (err) {
      if (isAccessError(err)) return denied()
      setError('Download failed. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return <div className="chat-image">
    {image ? <>
      <Preview file={image.blob} alt={image.name} />
      <button type="button" onClick={download} disabled={saving}><Download size={15} />
        {saving ? 'Downloading…' : 'Download ' + image.name}</button>
    </> : !error && <span>Loading image…</span>}
    {error && <span role="alert">{error} {!image && <button type="button" onClick={() => {
      setError('')
      setRetry(n => n + 1)
    }}>Retry</button>}</span>}
  </div>
}
