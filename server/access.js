import { getOwner } from './auth.js'
import { HttpError } from './utils.js'

export function createAccess(db) {
  function resolveOwner(request) {
    if (request.authUser?.id) return request.authUser.id
    const owner = getOwner(db)
    if (!owner) throw new HttpError(409, '请先完成初始化', 'SETUP_REQUIRED')
    return owner.id
  }

  async function read(request) {
    const mode = request.privacyMode || 'private'
    if (request.authUser || mode === 'public_read' || mode === 'public') {
      request.ownerId = resolveOwner(request)
      return
    }
    throw new HttpError(401, '请先登录', 'AUTH_REQUIRED')
  }

  async function write(request) {
    const mode = request.privacyMode || 'private'
    if (request.authUser || mode === 'public') {
      request.ownerId = resolveOwner(request)
      return
    }
    if (mode === 'public_read') {
      throw new HttpError(403, '当前处于「公开只读」模式，登录后才能修改', 'READ_ONLY')
    }
    throw new HttpError(401, '请先登录', 'AUTH_REQUIRED')
  }

  async function authOnly(request) {
    if (!request.authUser) throw new HttpError(401, '请先登录', 'AUTH_REQUIRED')
    request.ownerId = request.authUser.id
  }

  return { read, write, authOnly, resolveOwner }
}
