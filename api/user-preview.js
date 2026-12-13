// Link previews for shared user pages (https://misazon.app/u/<username>). vercel.json sends ONLY
// link-preview crawlers (WhatsApp, iMessage, Facebook, Slack…) for /u/* here; everyone else gets the
// normal app. Returns a tiny HTML page whose <meta> tags carry the person's name, bio and photo.
//
// Privacy: the page is looked up with get_user_page(), which hides a private page's details from
// anyone but its owner. We only use the details when is_public is exactly true; for an unknown
// username or a private page the preview is the generic Mi Sazón one, so nothing leaks.

const SITE = 'https://misazon.app'
const DEFAULT_IMAGE = `${SITE}/icons/icon-512.png`
const GENERIC = { title: 'Mi Sazón', description: 'Your personal and social recipe book.', image: DEFAULT_IMAGE }

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

// "@juan", "juan/" or "juan/anything" → "juan" (only letters, digits, _ and -); anything else → null
export function parseUsername(p) {
  const first = String(p ?? '').replace(/^\/+/, '').split('/')[0].replace(/^@+/, '')
  return /^[A-Za-z0-9_-]{1,40}$/.test(first) ? first : null
}

// Build the preview for a row returned by get_user_page. Returns null unless the page is public.
export function previewFor(row) {
  if (!row || row.is_public !== true || !row.username) return null
  const name = String(row.display_name ?? '').trim()
  const bio = String(row.bio ?? '').replace(/\s+/g, ' ').trim()
  const avatar = typeof row.avatar_url === 'string' && /^https:\/\//i.test(row.avatar_url) ? row.avatar_url : null
  return {
    title: name ? `${name} (@${row.username}) · Mi Sazón` : `@${row.username} · Mi Sazón`,
    description: bio.slice(0, 200) || 'Recipes on Mi Sazón.',
    image: avatar || DEFAULT_IMAGE,
    url: `${SITE}/u/${row.username}`,
    isProfile: true,
  }
}

export function renderPage({ title, description, image, url, isProfile = false }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="icon" type="image/png" sizes="192x192" href="${SITE}/icons/icon-192.png">
<link rel="apple-touch-icon" href="${SITE}/icons/icon-192.png">
<meta property="og:site_name" content="Mi Sazón">
<meta property="og:type" content="${isProfile ? 'profile' : 'website'}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:url" content="${esc(url)}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(image)}">
</head><body><p><a href="${esc(url)}">${esc(title)}</a></p></body></html>`
}

export default async function handler(req, res) {
  const username = parseUsername(req.query?.u)
  let row = null

  try {
    if (username && process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY) {
      const r = await fetch(`${process.env.VITE_SUPABASE_URL}/rest/v1/rpc/get_user_page`, {
        method: 'POST',
        headers: {
          apikey: process.env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${process.env.VITE_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ p_username: username }),
      })
      if (r.ok) {
        const data = await r.json()
        row = Array.isArray(data) ? data[0] || null : data
      }
    }
  } catch (e) {
    console.error('user-preview lookup failed:', e)
  }

  const page = previewFor(row) || { ...GENERIC, url: username ? `${SITE}/u/${username}` : SITE }

  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  // Short cache: if someone makes their page private, the old preview should disappear quickly
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
  res.status(200).send(renderPage(page))
}
