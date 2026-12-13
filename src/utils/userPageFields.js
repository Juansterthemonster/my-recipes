import { getNativeShare } from './inApp'

/* Small helpers for the optional user-page fields. Every optional field stays null until the person
   types or picks it themselves — nothing is ever filled in from sign-in data. */

export const LIMITS = { displayName: 40, bio: 160, location: 50, website: 200 }

// Length the way Postgres char_length counts it (a code point, so an emoji is 1, not 2)
export const charLen = s => Array.from(s || '').length

// '' / whitespace → null, otherwise the trimmed text
export function cleanText(s) {
  const v = (s ?? '').trim()
  return v === '' ? null : v
}

// Accepts "instagram.com/you" or a full http(s) address. Returns { url } on success, { empty: true } for
// blank input, or { error: 'invalid' | 'long' }.
export function normalizeWebsite(input) {
  const raw = (input ?? '').trim()
  if (!raw) return { empty: true }
  if (/\s/.test(raw)) return { error: 'invalid' }
  // Any other scheme (javascript:, data:, mailto: …) is rejected; a bare "host:8080" is not a scheme
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^https?:\/\//i.test(raw) && !/^[^/]+:\d+(\/|$)/.test(raw)) {
    return { error: 'invalid' }
  }
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
  let u
  try { u = new URL(withScheme) } catch { return { error: 'invalid' } }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { error: 'invalid' }
  if (!u.hostname.includes('.') || u.hostname.startsWith('.') || u.hostname.endsWith('.')) return { error: 'invalid' }
  const url = withScheme
  if (charLen(url) > LIMITS.website) return { error: 'long' }
  return { url }
}

// "https://www.instagram.com/juanster/" → "www.instagram.com/juanster" (shown without the scheme)
export function displayWebsite(url) {
  return (url || '').replace(/^https?:\/\//i, '').replace(/\/+$/, '')
}

// Only ever link http(s) addresses, even if a bad value somehow reached the database
export function safeHref(url) {
  return /^https?:\/\//i.test(url || '') ? url : null
}

export const USER_PAGE_ORIGIN = 'https://misazon.app'
export const userPageUrl = username => `${USER_PAGE_ORIGIN}/u/${username}`

// Same 3-step share as a recipe: native share sheet (Android app) → Web Share → clipboard.
// Resolves 'copied' when the link landed on the clipboard, 'shared' when a share sheet handled it,
// or null when nothing happened (cancelled / unavailable).
export async function shareLink({ title, url }) {
  const nativeShare = getNativeShare()
  if (nativeShare) {
    try { await nativeShare.share({ title, text: title, url, dialogTitle: title }); return 'shared' }
    catch (err) { if (/cancel/i.test(String(err?.message || err))) return null }
  }
  if (navigator.share) {
    try { await navigator.share({ title, url }); return 'shared' }
    catch (err) { if (err?.name === 'AbortError') return null }
  }
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(url); return 'copied' } catch { /* try execCommand */ }
  }
  try {
    const el = document.createElement('textarea')
    el.value = url
    el.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0'
    document.body.appendChild(el)
    el.focus(); el.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(el)
    return ok ? 'copied' : null
  } catch { return null }
}
