/**
 * Utility untuk enrich informasi creator/pembuat (display_name & username)
 * dari database autentikasi (AUTH_DB atau DB).
 * Menghindari ketergantungan SQL cross-database JOIN pada Cloudflare D1.
 */

export async function enrichWithCreatorInfo<T extends { user_id?: number | null; creator_name?: string | null; creator_username?: string | null }>(
  items: T[],
  authDb?: D1Database
): Promise<T[]> {
  if (!items || items.length === 0 || !authDb) {
    return items
  }

  const userIds = Array.from(
    new Set(
      items
        .map(i => i.user_id)
        .filter((id): id is number => typeof id === 'number' && !isNaN(id) && id > 0)
    )
  )

  if (userIds.length === 0) {
    return items
  }

  try {
    const placeholders = userIds.map(() => '?').join(',')
    const stmt = authDb.prepare(
      `SELECT id, username, display_name FROM users WHERE id IN (${placeholders})`
    ).bind(...userIds)

    const { results } = await stmt.all<{ id: number; username: string; display_name: string | null }>()

    const userMap = new Map<number, { username: string; display_name: string | null }>()
    for (const u of (results || [])) {
      userMap.set(u.id, u)
    }

    for (const item of items) {
      if (item.user_id && userMap.has(item.user_id)) {
        const u = userMap.get(item.user_id)!
        item.creator_name = u.display_name || u.username
        item.creator_username = u.username
      }
    }
  } catch {
    // Jika tabel users belum tersedia di authDb atau query gagal, abaikan secara aman
  }

  return items
}

export async function enrichSingleWithCreatorInfo<T extends { user_id?: number | null; creator_name?: string | null; creator_username?: string | null }>(
  item: T | null | undefined,
  authDb?: D1Database
): Promise<T | null | undefined> {
  if (!item || !item.user_id || !authDb) {
    return item
  }

  try {
    const u = await authDb.prepare(
      'SELECT id, username, display_name FROM users WHERE id = ?'
    ).bind(item.user_id).first<{ id: number; username: string; display_name: string | null }>()

    if (u) {
      item.creator_name = u.display_name || u.username
      item.creator_username = u.username
    }
  } catch {
    // Abaikan kegagalan secara aman
  }

  return item
}

