// AdSense authorisation is emitted only with a valid publisher ID.
export function GET() {
  const id = process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER_ID ?? ''
  if (!/^ca-pub-\d{16}$/.test(id))
    return new Response('No AdSense publisher configured.\n', {
      status: 404,
      headers: { 'Content-Type': 'text/plain' },
    })
  return new Response('google.com, ' + id.replace('ca-', '') + ', DIRECT, f08c47fec0942fa0\n', {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
