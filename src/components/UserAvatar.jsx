import { useState } from 'react'

/* Round avatar for a user page. Uses the uploaded photo when there is one (and it loads); otherwise a
   Deep Teal circle with the first letter of the @username in Fraunces. The letter comes from the public
   username only — never from an email, a sign-in provider or any other private source. */
export default function UserAvatar({ url, username, size = 96 }) {
  const [failedUrl, setFailedUrl] = useState(null)   // the url that failed to load (a new url gets a fresh try)
  const failed = failedUrl === url
  const letter = (username || '?').trim().charAt(0).toUpperCase() || '?'
  const box = { width: size, height: size, borderRadius: '50%', flexShrink: 0, overflow: 'hidden' }

  if (url && !failed) {
    return (
      <img
        src={url} alt="" width={size} height={size}
        loading="lazy" decoding="async" onError={() => setFailedUrl(url)}
        style={{ ...box, objectFit: 'cover', display: 'block', background: 'var(--cream-mid)' }}
      />
    )
  }
  return (
    <div aria-hidden="true" style={{
      ...box, background: '#0C3D4E', color: '#F9F6F0',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: 'var(--font-display)', fontWeight: 400, fontSize: size * 0.44, lineHeight: 1,
    }}>{letter}</div>
  )
}
