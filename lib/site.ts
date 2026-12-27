// Public address of the site. Used for share links and structured data.
// Set NEXT_PUBLIC_SITE_URL in .env.local after hosting; locally it falls back to localhost.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(
  /\/$/,
  '',
)
