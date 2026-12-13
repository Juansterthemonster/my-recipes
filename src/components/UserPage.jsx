import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../supabase'
import { useI18n } from '../i18n'
import MasonryGrid from './MasonryGrid'
import { PublicRecipeCard } from './RecipeCards'
import { SearchBar, FilterBar } from './Browse'
import { ShareBtn } from './Detail'
import EditUserPageModal from './EditUserPageModal'
import GlassDialog from './GlassDialog'
import UserAvatar from './UserAvatar'
import { BottomSheet, SheetRow } from './MobileNav'
import { RecipeGridSkeleton } from './Skeletons'
import { GLASS } from '../utils/glass'
import { useIsPhone } from '../utils/useIsPhone'
import { markListDirty } from '../utils/listCache'
import { sortRecipes, EXPLORE_SORTS } from '../utils/sortRecipes'
import { TIME_FILTERS } from '../utils/timeFilters'
import { displayWebsite, safeHref, shareLink, userPageUrl } from '../utils/userPageFields'

/* ─────────────────────────────────────────────────────────────────────────────
   UserPage — /u/<username>: a person's public page.
   Header (avatar or monogram, optional display name, @username, optional bio / location / link,
   public recipe count) + their public recipes with the same search, filters and sort as Explore.

   • Nothing optional is ever filled in for the person: an unset field is simply not drawn.
   • States: public · public with no recipes · private (visitor) · private (owner, with a banner) ·
     blocked by me · username not found · couldn't load · signed out (read-only; Like asks to sign in).
   • Works signed out: get_user_page() and public recipes are readable without an account.
   ───────────────────────────────────────────────────────────────────────────── */

const ERR = '#B3261E'
const REPORT_REASONS = ['inappropriate', 'spam', 'other']

const pill = {
  ...GLASS, color: 'var(--text-primary)', borderRadius: 'var(--r-full)',
  fontFamily: 'var(--font-body)', fontSize: '0.82rem', fontWeight: 500, letterSpacing: '0.03em',
  padding: '9px 18px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center',
}
const primaryBtn = {
  background: 'var(--green-primary)', color: 'var(--on-primary)', border: 'none',
  borderRadius: 'var(--r-full)', fontFamily: 'var(--font-body)', fontSize: '0.88rem', fontWeight: 500,
  padding: '11px 24px', cursor: 'pointer', letterSpacing: '0.02em',
}
const outlineBtn = {
  fontSize: '0.9rem', fontWeight: 500, padding: '10px 24px', borderRadius: 'var(--r-full)',
  border: '1.5px solid var(--green-primary)', background: 'transparent', color: 'var(--text-primary)',
  cursor: 'pointer', fontFamily: 'var(--font-body)',
}
const errText = { color: ERR, fontFamily: 'var(--font-body)', fontSize: '0.8rem', lineHeight: 1.4, margin: '8px 0 0' }

const publicAt = r => new Date(r.made_public_at || r.created_at).getTime()

/* ─── ICONS ─────────────────────────────────────────────────────────────────── */
const svgp = { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, style: { flexShrink: 0 } }
const PinIcon  = () => <svg {...svgp}><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
const LinkIcon = () => <svg {...svgp}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
const KebabIcon = () => (
  <svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="12" cy="5" r="1.75" /><circle cx="12" cy="12" r="1.75" /><circle cx="12" cy="19" r="1.75" />
  </svg>
)

/* ─── TOP BAR ───────────────────────────────────────────────────────────────── */
function TopBar({ onBack, children }) {
  const { t } = useI18n()
  return (
    <div
      style={{ background: 'var(--cream)' }}
      className="
        px-5 py-[14px] flex items-center justify-between gap-3 sticky top-0 z-10
        lg:w-screen lg:-ml-[max(0px,calc((100vw-1400px)/2))]
        lg:pl-[max(40px,calc((100vw-1400px)/2+40px))]
        lg:pr-[max(40px,calc((100vw-1400px)/2+40px))]
      "
    >
      <button onClick={onBack} style={{
        background: 'none', border: 'none', cursor: 'pointer', padding: 0,
        fontFamily: 'var(--font-body)', fontSize: '1.1rem', fontWeight: 600,
        color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6,
      }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>
        {t('userPage.back')}
      </button>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{children}</div>
    </div>
  )
}

/* A calm centred message (not found, private, blocked, couldn't load) */
function CenterMessage({ title, body, children }) {
  return (
    <div style={{ textAlign: 'center', padding: '56px 24px', maxWidth: 380, margin: '0 auto' }}>
      <p style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', color: 'var(--text-primary)', margin: '0 0 10px', fontWeight: 400, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{title}</p>
      {body && <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.9rem', color: 'var(--text-secondary)', margin: '0 0 26px', lineHeight: 1.55 }}>{body}</p>}
      {children}
    </div>
  )
}

function InfoCard({ title, sub }) {
  return (
    <div style={{
      background: 'var(--surface)', borderRadius: 14, border: '1px solid var(--border-soft)',
      padding: '44px 24px', textAlign: 'center',
    }}>
      <div style={{ fontFamily: 'var(--font-body)', fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: sub ? 8 : 0 }}>{title}</div>
      {sub && <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, maxWidth: 320, margin: '0 auto' }}>{sub}</div>}
    </div>
  )
}

/* ─── HEADER ────────────────────────────────────────────────────────────────── */
function PageHeader({ page, count }) {
  const { t } = useI18n()
  const href = safeHref(page.website_url)
  const meta = []
  if (page.location) meta.push(
    <span key="loc" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><PinIcon /><span style={{ overflowWrap: 'anywhere' }}>{page.location}</span></span>
  )
  if (href) meta.push(
    <a key="url" href={href} target="_blank" rel="noopener noreferrer nofollow ugc" style={{
      display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-primary)',
      textDecoration: 'underline', textUnderlineOffset: 3, minWidth: 0,
    }}><LinkIcon /><span style={{ overflowWrap: 'anywhere' }}>{displayWebsite(page.website_url)}</span></a>
  )

  return (
    <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start', marginBottom: 22 }}>
      <UserAvatar url={page.avatar_url} username={page.username} size={96} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <h1 className="text-[1.6rem] md:text-[2rem]" style={{
          fontFamily: 'var(--font-display)', fontWeight: 400, color: 'var(--text-primary)',
          lineHeight: 1.12, letterSpacing: '-0.01em', margin: 0, overflowWrap: 'anywhere', textWrap: 'balance',
        }}>{page.display_name || `@${page.username}`}</h1>
        {page.display_name && (
          <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.95rem', color: 'var(--text-secondary)', marginTop: 4, overflowWrap: 'anywhere' }}>@{page.username}</div>
        )}
        {page.bio && (
          <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.98rem', lineHeight: 1.6, color: 'var(--text-secondary)', margin: '12px 0 0', whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{page.bio}</p>
        )}
        {meta.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', marginTop: 12, fontFamily: 'var(--font-body)', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{meta}</div>
        )}
        {count > 0 && (
          <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-tertiary)', marginTop: 14 }}>
            {t('userPage.recipeCount', { count })}
          </div>
        )}
      </div>
    </div>
  )
}

function HeaderSkeleton() {
  return (
    <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start', marginBottom: 26 }}>
      <div className="skeleton" style={{ width: 96, height: 96, borderRadius: '50%', flexShrink: 0 }} />
      <div style={{ flex: 1, paddingTop: 6 }}>
        <div className="skeleton" style={{ width: '48%', height: 26, borderRadius: 999, marginBottom: 12 }} />
        <div className="skeleton" style={{ width: '30%', height: 14, borderRadius: 999 }} />
      </div>
    </div>
  )
}

/* ─── REPORT DIALOG ─────────────────────────────────────────────────────────── */
function ReportDialog({ page, uid, onClose, onDone }) {
  const { t } = useI18n()
  const [reason, setReason] = useState('')
  const [note, setNote]     = useState('')
  const [error, setError]   = useState('')
  const [sending, setSending] = useState(false)
  const busy = useRef(false)

  async function submit() {
    if (busy.current) return
    if (!reason) { setError(t('userPage.reportDialog.errorReason')); return }
    busy.current = true; setSending(true); setError('')
    const trimmed = note.trim()
    const { error: err } = await supabase.from('reports').insert({
      reporter_id: uid,
      recipe_id: null,
      recipe_name: `@${page.username}`,
      author_id: page.user_id,
      reason,
      note: trimmed ? trimmed.slice(0, 500) : null,
      target_type: 'profile',
    })
    busy.current = false; setSending(false)
    if (err) { setError(t('userPage.reportDialog.error')); return }
    onDone()
  }

  return (
    <GlassDialog open onClose={onClose} label={t('userPage.reportDialog.title', { name: page.username })} maxWidth={440} solid>
      <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 400, fontSize: '1.35rem', color: 'var(--text-primary)', margin: '0 0 8px', lineHeight: 1.2, overflowWrap: 'anywhere' }}>
        {t('userPage.reportDialog.title', { name: page.username })}
      </h2>
      <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: '0 0 16px' }}>{t('userPage.reportDialog.body')}</p>
      <div role="radiogroup" aria-label={t('userPage.report')} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
        {REPORT_REASONS.map(r => {
          const on = reason === r
          return (
            <button key={r} type="button" role="radio" aria-checked={on}
              onClick={() => { setReason(r); setError('') }}
              style={{
                textAlign: 'left', padding: '12px 16px', borderRadius: 10, cursor: 'pointer',
                border: `1.5px solid ${on ? 'var(--green-primary)' : 'var(--border-soft)'}`,
                background: on ? 'var(--green-tint)' : 'var(--surface)',
                color: 'var(--text-primary)', fontFamily: 'var(--font-body)', fontSize: '0.92rem', fontWeight: on ? 600 : 400,
              }}>{t(`userPage.reportDialog.reason.${r}`)}</button>
          )
        })}
      </div>
      <textarea
        value={note} rows={3} maxLength={500} onChange={e => setNote(e.target.value)}
        placeholder={t('userPage.reportDialog.note')} aria-label={t('userPage.reportDialog.note')}
        style={{
          width: '100%', boxSizing: 'border-box', background: 'var(--surface)', border: '1.5px solid var(--border)',
          borderRadius: 8, fontFamily: 'var(--font-body)', fontSize: '0.95rem', color: 'var(--text-primary)',
          padding: '10px 14px', outline: 'none', resize: 'vertical', lineHeight: 1.5,
        }}
      />
      {error && <p role="alert" style={errText}>{error}</p>}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 16, flexWrap: 'wrap' }}>
        <button type="button" onClick={submit} style={{ ...primaryBtn, opacity: sending ? 0.7 : 1 }}>
          {sending ? t('userPage.reportDialog.sending') : t('userPage.reportDialog.send')}
        </button>
        <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '11px 14px', fontFamily: 'var(--font-body)', fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
          {t('userPage.cancel')}
        </button>
      </div>
    </GlassDialog>
  )
}

/* ─── BLOCK DIALOG ──────────────────────────────────────────────────────────── */
function BlockDialog({ page, uid, onClose, onDone }) {
  const { t } = useI18n()
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)
  const busy = useRef(false)

  async function confirm() {
    if (busy.current) return
    busy.current = true; setWorking(true); setError('')
    const { error: err } = await supabase.from('blocked_users').insert({ blocker_id: uid, blocked_id: page.user_id })
    busy.current = false; setWorking(false)
    // 23505 = already blocked: same end result
    if (err && err.code !== '23505') { setError(t('userPage.blockDialog.error')); return }
    onDone()
  }

  return (
    <GlassDialog open onClose={onClose} label={t('userPage.blockDialog.title', { name: page.username })} maxWidth={420} solid>
      <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 400, fontSize: '1.35rem', color: 'var(--text-primary)', margin: '0 0 8px', lineHeight: 1.2, overflowWrap: 'anywhere' }}>
        {t('userPage.blockDialog.title', { name: page.username })}
      </h2>
      <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.55, margin: '0 0 18px' }}>{t('userPage.blockDialog.body')}</p>
      {error && <p role="alert" style={{ ...errText, margin: '0 0 14px' }}>{error}</p>}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button type="button" onClick={confirm} style={{ ...primaryBtn, background: ERR, color: '#fff', opacity: working ? 0.7 : 1 }}>
          {working ? t('userPage.blockDialog.working') : t('userPage.blockDialog.confirm')}
        </button>
        <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '11px 14px', fontFamily: 'var(--font-body)', fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
          {t('userPage.cancel')}
        </button>
      </div>
    </GlassDialog>
  )
}

/* ─── PAGE ──────────────────────────────────────────────────────────────────── */
export default function UserPage({ username, session, onBack, onExplore, onSelectRecipe, onRequireAccount, onSignIn, onToast }) {
  const { t, lang } = useI18n()
  const isPhone = useIsPhone()
  const uid = session?.user?.id || null

  const [status, setStatus]   = useState('loading')   // loading | ready | notfound | error
  const [page, setPage]       = useState(null)
  const [blocked, setBlocked] = useState(false)
  const [recipes, setRecipes] = useState([])
  const [dialog, setDialog]   = useState(null)        // null | 'edit' | 'report' | 'block'
  const [menuOpen, setMenuOpen] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const [actionError, setActionError] = useState('')
  const [actionBusy, setActionBusy]   = useState(false)
  const actionBusyRef = useRef(false)
  const menuRef = useRef(null)
  const [reloadKey, setReloadKey] = useState(0)
  // Show the loading state and fetch again (retry, after unblocking)
  const reload = useCallback(() => { setActionError(''); setStatus('loading'); setReloadKey(k => k + 1) }, [])

  // Search / filters / sort — the same controls as Explore (kept here, not saved)
  const [search, setSearch] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [activeDietary, setActiveDietary] = useState([])
  const [activeMealTypes, setActiveMealTypes] = useState([])
  const [activeTime, setActiveTime] = useState([])
  const [sort, setSort] = useState('newest')
  const [seed, setSeed] = useState(1)

  const isOwner = !!uid && page?.user_id === uid

  // Fetch the page, my block state, and the public recipes (starts again when the name, the account or reloadKey changes)
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data, error } = await supabase.rpc('get_user_page', { p_username: username })
      if (cancelled) return
      if (error) { setStatus('error'); return }
      const row = Array.isArray(data) ? data[0] : data
      if (!row) { setPage(null); setStatus('notfound'); return }

      const owner = !!uid && row.user_id === uid
      let isBlocked = false
      if (uid && !owner) {
        const { data: b } = await supabase.from('blocked_users').select('blocked_id')
          .eq('blocker_id', uid).eq('blocked_id', row.user_id).maybeSingle()
        isBlocked = !!b
      }
      if (cancelled) return

      let list = []
      if (!isBlocked && (row.is_public || owner)) {
        const { data: recs, error: recErr } = await supabase.from('recipes').select('*')
          .eq('user_id', row.user_id).eq('is_public', true).is('starter_by', null)
        if (cancelled) return
        if (recErr) { setStatus('error'); return }
        let likedIds = new Set()
        const ids = (recs || []).map(r => r.id)
        if (uid && ids.length) {
          const { data: likes } = await supabase.from('likes').select('recipe_id').eq('user_id', uid).in('recipe_id', ids)
          likedIds = new Set((likes || []).map(l => l.recipe_id))
        }
        if (cancelled) return
        list = (recs || []).map(r => ({ ...r, author_username: row.username, is_liked: likedIds.has(r.id) }))
      }
      setPage(row); setBlocked(isBlocked); setRecipes(list); setStatus('ready')
    })()
    return () => { cancelled = true }   // also ignores answers that arrive after leaving the page
  }, [username, uid, reloadKey])

  // The ••• menu closes on an outside tap
  useEffect(() => {
    if (!menuOpen || isPhone) return
    const close = e => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [menuOpen, isPhone])

  async function handleShare() {
    const result = await shareLink({ title: `@${username}`, url: userPageUrl(page?.username || username) })
    if (result === 'copied') {
      setLinkCopied(true); setTimeout(() => setLinkCopied(false), 2000)
      onToast?.(t('userPage.linkCopiedToast'))
    }
  }

  async function toggleLike(recipe, e) {
    e.stopPropagation()
    if (!uid) { onRequireAccount?.('like', recipe); return }
    const next = !recipe.is_liked
    const set = v => setRecipes(prev => prev.map(r => (r.id === recipe.id ? { ...r, is_liked: v } : r)))
    set(next)
    const { error } = next
      ? await supabase.from('likes').insert({ user_id: uid, recipe_id: recipe.id })
      : await supabase.from('likes').delete().eq('user_id', uid).eq('recipe_id', recipe.id)
    if (error) set(!next); else markListDirty()
  }

  // Owner banner: switch the page on without opening the editor
  async function makePublic() {
    if (actionBusyRef.current) return
    actionBusyRef.current = true; setActionBusy(true); setActionError('')
    const { error } = await supabase.from('user_pages').upsert(
      { user_id: uid, is_public: true, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
    actionBusyRef.current = false; setActionBusy(false)
    if (error) { setActionError(t('userPage.makePublicError')); return }
    setPage(p => ({ ...p, is_public: true }))
  }

  async function unblock() {
    if (actionBusyRef.current) return
    actionBusyRef.current = true; setActionBusy(true); setActionError('')
    const { error } = await supabase.from('blocked_users').delete().eq('blocker_id', uid).eq('blocked_id', page.user_id)
    actionBusyRef.current = false; setActionBusy(false)
    if (error) { setActionError(t('userPage.unblockError')); return }
    markListDirty()
    onToast?.(t('userPage.unblockedToast', { name: page.username }))
    reload()
  }

  const toggle = setter => tag => setter(prev => (prev.includes(tag) ? prev.filter(x => x !== tag) : [...prev, tag]))

  /* ── search / filter / sort ── */
  const q = search.trim().toLowerCase()
  const matches = r => {
    if (q) {
      const hit = (r.name || '').toLowerCase().includes(q)
        || (r.cuisine || '').toLowerCase().includes(q)
        || (Array.isArray(r.ingredients) && r.ingredients.some(i => i?.name && i.name.toLowerCase().includes(q)))
      if (!hit) return false
    }
    if (activeDietary.length) {
      const tags = Array.isArray(r.dietary) ? r.dietary : []
      if (!activeDietary.every(f => tags.includes(f))) return false          // Dietary: AND
    }
    if (activeMealTypes.length) {
      const types = Array.isArray(r.meal_type) ? r.meal_type : (r.meal_type ? [r.meal_type] : [])
      if (!activeMealTypes.some(m => types.includes(m))) return false         // Meal type: OR
    }
    if (activeTime.length) {
      const maxMins = Math.max(...activeTime.map(l => TIME_FILTERS.find(f => f.label === l)?.maxMins ?? 0))
      const mins = r.total_time_min ?? r.total_time_max
      if (!mins || mins > maxMins) return false                                // Time: broadest range
    }
    return true
  }
  const shown = sortRecipes(recipes.filter(matches), sort, { dateOf: publicAt, seed, locale: lang })
  const hasActiveFilters = activeDietary.length > 0 || activeMealTypes.length > 0 || activeTime.length > 0
  const pickSort = mode => { if (mode === 'random') setSeed(Date.now()); setSort(mode) }

  /* ── what the top bar offers ── */
  const pageVisible = status === 'ready' && !blocked && (page?.is_public || isOwner)
  const topBar = (
    <TopBar onBack={onBack}>
      {pageVisible && (
        <ShareBtn onClick={handleShare} copied={linkCopied} label={t('userPage.share')} />
      )}
      {pageVisible && isOwner && (
        <button type="button" onClick={() => setDialog('edit')} style={pill}>{t('userPage.edit')}</button>
      )}
      {status === 'ready' && !uid && (
        <button type="button" onClick={onSignIn} style={pill}>{t('nav.signIn')}</button>
      )}
      {pageVisible && uid && !isOwner && (
        <div ref={menuRef} style={{ position: 'relative' }}>
          <button type="button" onClick={() => setMenuOpen(o => !o)}
            aria-label={t('userPage.more')} aria-haspopup="menu" aria-expanded={menuOpen}
            style={{
              width: 42, height: 42, padding: 0, ...GLASS, borderRadius: 'var(--r-full)',
              color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}><KebabIcon /></button>
          {!isPhone && menuOpen && (
            <div role="menu" style={{
              position: 'absolute', right: 0, top: 48, zIndex: 20, minWidth: 200,
              background: 'var(--surface)', border: '1px solid var(--border-soft)', borderRadius: 12,
              boxShadow: '0 8px 24px rgba(12,61,78,0.14)', padding: 6,
            }}>
              {[['report', t('userPage.report'), false], ['block', t('userPage.block', { name: page.username }), true]].map(([key, label, danger]) => (
                <button key={key} role="menuitem" onClick={() => { setMenuOpen(false); setDialog(key) }}
                  style={{
                    display: 'block', width: '100%', textAlign: 'left', padding: '10px 12px', border: 'none', borderRadius: 8,
                    background: 'transparent', cursor: 'pointer', fontFamily: 'var(--font-body)', fontSize: '0.9rem',
                    color: danger ? 'var(--danger-alt)' : 'var(--text-primary)', overflowWrap: 'anywhere',
                  }}>{label}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </TopBar>
  )

  const wrap = children => (
    <div className="min-h-screen" style={{ background: 'var(--cream)' }}>
      {topBar}
      {children}
      {isPhone && page && (
        <BottomSheet open={menuOpen} onClose={() => setMenuOpen(false)} label={t('userPage.more')}>
          <SheetRow onClick={() => { setMenuOpen(false); setDialog('report') }}>{t('userPage.report')}</SheetRow>
          <SheetRow last danger onClick={() => { setMenuOpen(false); setDialog('block') }}>{t('userPage.block', { name: page.username })}</SheetRow>
        </BottomSheet>
      )}
      {dialog === 'edit' && page && (
        <EditUserPageModal
          userId={uid} username={page.username} initial={page}
          onClose={() => setDialog(null)}
          onSaved={row => { setPage(p => ({ ...p, ...row })); onToast?.(t('userPage.editDialog.savedToast')) }}
        />
      )}
      {dialog === 'report' && page && (
        <ReportDialog page={page} uid={uid} onClose={() => setDialog(null)}
          onDone={() => { setDialog(null); onToast?.(t('userPage.reportedToast')) }} />
      )}
      {dialog === 'block' && page && (
        <BlockDialog page={page} uid={uid} onClose={() => setDialog(null)}
          onDone={() => { setDialog(null); markListDirty(); setBlocked(true); setRecipes([]); onToast?.(t('userPage.blockedToast', { name: page.username })) }} />
      )}
    </div>
  )

  /* ── states ── */
  if (status === 'loading') {
    return wrap(
      <div className="px-4 pt-4 pb-10 lg:px-10">
        <HeaderSkeleton />
        <RecipeGridSkeleton />
      </div>
    )
  }
  if (status === 'error') {
    return wrap(
      <CenterMessage title={t('userPage.loadError')}>
        <button type="button" onClick={reload} style={outlineBtn}>{t('userPage.retry')}</button>
      </CenterMessage>
    )
  }
  if (status === 'notfound') {
    return wrap(
      <CenterMessage title={t('userPage.notFound.title', { name: username })} body={t('userPage.notFound.body')}>
        <button type="button" onClick={onExplore} style={outlineBtn}>{t('userPage.notFound.cta')}</button>
      </CenterMessage>
    )
  }
  if (blocked) {
    return wrap(
      <CenterMessage title={t('userPage.blocked.title', { name: page.username })} body={t('userPage.blocked.body')}>
        <button type="button" onClick={unblock} style={{ ...outlineBtn, opacity: actionBusy ? 0.7 : 1 }}>{t('userPage.unblock')}</button>
        {actionError && <p role="alert" style={{ ...errText, textAlign: 'center' }}>{actionError}</p>}
      </CenterMessage>
    )
  }
  if (!page.is_public && !isOwner) {
    return wrap(
      <CenterMessage title={t('userPage.private.title')} body={t('userPage.private.body', { name: page.username })}>
        <button type="button" onClick={onExplore} style={outlineBtn}>{t('userPage.notFound.cta')}</button>
      </CenterMessage>
    )
  }

  return wrap(
    <>
      <div className="px-4 pt-4 lg:px-10">
        {/* Owner viewing their own private page: a warm banner with quick actions */}
        {isOwner && !page.is_public && (
          <div style={{ marginBottom: 22 }}>
            <div style={{
              background: 'var(--cream-mid)', border: '1px solid var(--border-soft)', borderRadius: 12,
              padding: '12px 16px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12,
            }}>
              <span style={{ fontFamily: 'var(--font-body)', fontSize: '0.9rem', color: 'var(--text-primary)', lineHeight: 1.4 }}>{t('userPage.ownerPrivate')}</span>
              <span style={{ display: 'inline-flex', gap: 8 }}>
                <button type="button" onClick={makePublic} style={{ ...primaryBtn, padding: '8px 18px', fontSize: '0.82rem', opacity: actionBusy ? 0.7 : 1 }}>{t('userPage.makePublic')}</button>
                <button type="button" onClick={() => setDialog('edit')} style={{ ...pill, padding: '8px 18px' }}>{t('userPage.edit')}</button>
              </span>
            </div>
            {actionError && <p role="alert" style={errText}>{actionError}</p>}
          </div>
        )}
        <PageHeader page={page} count={recipes.length} />
      </div>

      {recipes.length > 0 && (
        <>
          <SearchBar
            search={search} onSearch={setSearch}
            filtersOpen={filtersOpen} onToggleFilters={() => setFiltersOpen(o => !o)}
            hasActiveFilters={hasActiveFilters}
            sort={{ options: EXPLORE_SORTS, value: sort, onChange: pickSort }}
          />
          {filtersOpen && (
            <FilterBar
              activeDietary={activeDietary}     onToggleDietary={toggle(setActiveDietary)}
              activeMealTypes={activeMealTypes} onToggleMealType={toggle(setActiveMealTypes)}
              activeTime={activeTime}           onToggleTime={toggle(setActiveTime)}
            />
          )}
        </>
      )}

      <div className="px-4 pt-4 pb-10 lg:px-10">
        {recipes.length === 0 ? (
          isOwner
            ? <InfoCard title={t('userPage.emptyOwner')} sub={t('userPage.emptyOwnerSub')} />
            : <InfoCard title={t('userPage.emptyVisitor')} sub={t('userPage.emptyVisitorSub', { name: page.username })} />
        ) : shown.length === 0 ? (
          <InfoCard title={t('empty.noMatches')} sub={t('empty.tryDifferent')} />
        ) : (
          <MasonryGrid
            items={shown}
            getKey={r => r.id}
            renderItem={recipe => (
              <PublicRecipeCard
                recipe={recipe}
                onClick={() => onSelectRecipe(recipe)}
                onToggleLike={e => toggleLike(recipe, e)}
              />
            )}
          />
        )}
      </div>
    </>
  )
}
