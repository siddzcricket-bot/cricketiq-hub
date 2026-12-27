// Only validated local room paths can be preserved through sign-in. Never
// accept a caller-supplied external redirect.
export function safeRoomReturn(value: unknown): string {
  if (typeof value !== 'string' || value.length > 200) return '/'
  if (value === '/profile' || value === '/contributor' || value === '/bookmarks') return value
  if (
    value === '/games/auction/automatic' ||
    /^\/games\/auction\/automatic\?mode=(solo|multi)$/.test(value) ||
    /^\/games\/auction\/automatic\?game=[0-9a-f-]{36}$/i.test(value)
  )
    return value
  try {
    const url = new URL(value, 'https://local.invalid')
    if (url.origin !== 'https://local.invalid' || url.pathname !== '/rooms') return '/'
    const code = url.searchParams.get('code')
    const room = url.searchParams.get('room')
    if (code && /^[a-z0-9-]{1,50}$/i.test(code)) return '/rooms?code=' + encodeURIComponent(code)
    if (room && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(room))
      return '/rooms?room=' + encodeURIComponent(room)
    return '/rooms'
  } catch {
    return '/'
  }
}
