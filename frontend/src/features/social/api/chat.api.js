import api from '../../../lib/axios.js'

const root = '/api/v1/social'
const groupPath = id => root + '/groups/' + encodeURIComponent(id)
const mediaPath = id => root + '/media/' + encodeURIComponent(id)
const data = response => response.data.data

export const getMessages = (groupId, cursor, signal) =>
  api.get(groupPath(groupId) + '/messages', { params: { limit: 30, cursor }, signal }).then(data)

export const sendMessage = (groupId, content, mediaId, signal) =>
  api.post(groupPath(groupId) + '/messages', { content, mediaId }, { signal }).then(data)

export const deleteMessage = (id, signal) =>
  api.delete(root + '/messages/' + encodeURIComponent(id), { signal }).then(data)

export function validateImage(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Choose a JPEG, PNG or WebP image.'
  if (!file.size || file.size > 10 * 1024 * 1024) return 'Choose an image up to 10 MB.'
  return ''
}

export async function uploadImage(groupId, file, signal) {
  const path = groupPath(groupId) + '/media'
  const { mediaId, uploadUrl } = await api.post(path + '/upload-url', {
    originalName: file.name, mimeType: file.type, sizeBytes: file.size,
  }, { signal }).then(data)
  // Only the signed PUT goes to storage. Never forward the session or cookies.
  const result = await fetch(uploadUrl, {
    method: 'PUT', headers: { 'Content-Type': file.type }, body: file, credentials: 'omit',
    redirect: 'error', referrerPolicy: 'no-referrer', signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
  })
  if (!result.ok) throw new Error('Image upload failed')
  await api.post(path + '/complete', { mediaId }, { signal, timeout: 60000 })
  return mediaId
}

export const getMedia = (id, signal) => api.get(mediaPath(id), { signal }).then(data)

export const readImage = (id, thumbnail, signal) =>
  api.get(mediaPath(id) + (thumbnail ? '/thumbnail' : '/download'), {
    responseType: 'blob', timeout: 60000, signal,
  }).then(response => response.data)
