import { getThemePref, setThemePref } from '../utils/theme'
import { useState, useEffect } from 'react'
import { GLASS } from '../utils/glass'
import GlassDialog from './GlassDialog'
import EditUserPageModal from './EditUserPageModal'
import BlockedUsersDialog from './BlockedUsersDialog'
import { supabase } from '../supabase'
import { useI18n, LANGUAGES, translate } from '../i18n'
import { getAiConsent, setAiConsent, AI_DAILY_LIMIT } from '../utils/aiPaste'

/* ─── SHARED STYLE TOKENS ────────────────────────────────────────────────────
   These mirror the values defined in AuthScreen.jsx — kept local so this
   component is self-contained and doesn't create a cross-component dependency. */
const inp = {
  width: '100%', background: 'var(--surface)', border: '1.5px solid var(--border)',
  borderRadius: 8, fontFamily: 'var(--font-body)', fontSize: '1rem',
  color: 'var(--text-primary)', padding: '10px 14px', outline: 'none',
  transition: 'border-color 180ms', boxSizing: 'border-box',
}
const lbl = {
  display: 'block', fontSize: '0.68rem', fontWeight: 500, letterSpacing: '0.08em',
  textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: 6,
  fontFamily: 'var(--font-body)',
}
const btnPrimary = {
  width: '100%', background: 'var(--green-primary)', color: 'var(--text-on-dark)',
  border: 'none', borderRadius: 'var(--r-full)', fontFamily: 'var(--font-body)',
  fontSize: '0.9rem', fontWeight: 500, padding: '12px 22px',
  cursor: 'pointer', transition: 'background 180ms', letterSpacing: '0.02em',
}
// Same as btnPrimary but hugs its label like the other CTAs in the app
const btnHug = {
  ...btnPrimary, width: 'auto', display: 'inline-flex', alignItems: 'center',
  justifyContent: 'center', padding: '10px 24px',
}
const linkBtn = {
  background: 'none', border: 'none', padding: 0, cursor: 'pointer',
  fontFamily: 'var(--font-body)', fontSize: '0.85rem', fontWeight: 500,
  color: 'var(--text-secondary)', textDecoration: 'underline', textUnderlineOffset: 3,
}
const card = {
  background: 'var(--surface)', borderRadius: 'var(--r-lg)',
  border: '1px solid var(--border-soft)', padding: '20px 24px',
}
const sectionLabel = {
  fontSize: '0.68rem', fontWeight: 500, letterSpacing: '0.12em',
  textTransform: 'uppercase', color: 'var(--text-tertiary)',
  marginBottom: 14, fontFamily: 'var(--font-body)',
}
const errBlock = {
  background: 'var(--danger-bg)', border: '1px solid var(--danger-border)', borderRadius: 8,
  padding: '10px 14px', color: 'var(--danger-text)',
  fontFamily: 'var(--font-body)', fontSize: '0.875rem', marginBottom: 16,
}

const USERNAME_RE = /^[a-zA-Z0-9_-]+$/

function focus(e) { e.target.style.borderColor = 'var(--border-focus)' }
function blur(e)  { e.target.style.borderColor = 'var(--border)' }

/* ─── EYE ICON ───────────────────────────────────────────────────────────────
   Identical to AuthScreen's EyeIcon — self-contained copy.                  */
function EyeIcon({ visible }) {
  return visible ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  )
}

/* ─── PASSWORD FIELD ──────────────────────────────────────────────────────── */
function PasswordField({ label, value, onChange, autoComplete }) {
  const { t } = useI18n()
  const [visible, setVisible] = useState(false)
  return (
    <div>
      <label style={lbl}>{label}</label>
      <div style={{ position: 'relative' }}>
        <input
          type={visible ? 'text' : 'password'}
          required
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          placeholder="••••••••"
          style={{ ...inp, paddingRight: 42 }}
          onFocus={focus}
          onBlur={blur}
        />
        <button
          type="button"
          onClick={() => setVisible(v => !v)}
          tabIndex={-1}
          aria-label={visible ? t('profile.hidePassword') : t('profile.showPassword')}
          style={{
            position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
            background: 'none', border: 'none', cursor: 'pointer', padding: 2,
            color: 'var(--text-secondary)', display: 'flex', alignItems: 'center',
            borderRadius: 4, transition: 'color 150ms',
          }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}
        >
          <EyeIcon visible={visible} />
        </button>
      </div>
    </div>
  )
}

/* ─── STAT GRID ───────────────────────────────────────────────────────────── */
/* Reusable 2-column grid of labelled stats tiles.                             */
function StatGrid({ items, className = 'grid-cols-2' }) {
  return (
    <div className={`grid gap-2 lg:flex-1 lg:[grid-auto-rows:1fr] ${className}`}>
      {items.map(({ value, label }) => (
        <div key={label} style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', textAlign: 'center',
          background: 'var(--green-tint)', borderRadius: 'var(--r-md)',
          padding: '16px 12px', minHeight: 88,
        }}>
          <div style={{
            fontSize: '0.65rem', fontWeight: 600, letterSpacing: '0.1em',
            textTransform: 'uppercase', color: 'var(--text-tertiary)',
            fontFamily: 'var(--font-body)', marginBottom: 8,
          }}>{label}</div>
          <div style={{
            fontFamily: 'var(--font-display)', fontSize: '2rem', fontWeight: 400,
            color: 'var(--text-primary)', lineHeight: 1,
          }}>
            {value === null ? '—' : value}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ─── PROFILE ─────────────────────────────────────────────────────────────── */
export default function Profile({ session, username, onBack, onSignOut, onUsernameChange, onToast, isAdmin, adminEntryHidden = false, onToggleAdminEntry, onOpenAdmin, adminNewCount = 0, onOpenUserPage }) {
  const { t, lang, setLang } = useI18n()
  // Google-only accounts have no password to change
  const hasPassword = !session?.user?.identities || session.user.identities.some(i => i.provider === 'email')
  const [languageSaving, setLanguageSaving] = useState(false)
  const [aiOn, setAiOn] = useState(() => getAiConsent() === 'yes')
  const [themePref, setThemePrefState] = useState(getThemePref)
  // ── Delete account (confirmation modal)
  const [deleteOpen, setDeleteOpen]       = useState(false)
  const [deleteText, setDeleteText]       = useState('')
  const [deleting, setDeleting]           = useState(false)
  const [deleteError, setDeleteError]     = useState('')
  // ── Stats
  const [stats, setStats] = useState({
    totalCount:       null, // all my recipes (including private, copied, etc.)
    publicCount:      null, // my recipes marked is_public
    myCopiedCount:    null, // public recipes from others I've added to my recipes
    myLikedCount:     null, // public recipes from others I've liked
    theirCopiedCount: null, // times others copied my recipes
    theirLikedCount:  null, // times others liked my recipes
  })

  // ── Change username
  const [newUsername,   setNewUsername]   = useState(username || '')
  const [usernameStatus, setUsernameStatus] = useState(null) // null | 'checking' | 'available' | 'taken' | 'invalid'
  const [usernameLoading, setUsernameLoading] = useState(false)
  const [usernameError,   setUsernameError]   = useState(null)
  const [usernameSaved,   setUsernameSaved]   = useState(false)
  const [usernameOpen,    setUsernameOpen]    = useState(false)
  const [editPageOpen,    setEditPageOpen]    = useState(false)   // public user page editor
  const [blockedOpen,     setBlockedOpen]     = useState(false)   // blocked users list
  const [passwordOpen,    setPasswordOpen]    = useState(false)

  // ── Change password
  const [newPassword,     setNewPassword]     = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [passwordError,   setPasswordError]   = useState(null)

  /* ── Fetch stats on mount ───────────────────────────────────────────────── */
  useEffect(() => {
    async function fetchStats() {
      const userId = session.user.id

      // Run independent queries in parallel
      const [
        { count: publicCount },
        { data: myRecipes },
        { count: myCopiedCount },  // public recipes I copied from others
        { count: myLikedCount },   // public recipes I have liked
      ] = await Promise.all([
        // My public recipes
        supabase.from('recipes').select('*', { count: 'exact', head: true })
          .eq('user_id', userId).eq('is_public', true),
        // All my recipe IDs (for total count + others' activity queries)
        supabase.from('recipes').select('id').eq('user_id', userId),
        // Recipes I copied from others (copied_from is set = came from a public recipe)
        supabase.from('recipes').select('*', { count: 'exact', head: true })
          .eq('user_id', userId).not('copied_from', 'is', null),
        // Recipes I have liked (my rows in the likes table)
        supabase.from('likes').select('*', { count: 'exact', head: true })
          .eq('user_id', userId),
      ])

      const myIds = (myRecipes || []).map(r => r.id)
      const totalCount = myIds.length

      // Others' activity — requires a SECURITY DEFINER RPC to bypass RLS.
      //
      // WHY: two RLS policies block direct client queries:
      //   • recipes — other users' copies are private (is_public=false) so
      //     they're invisible to the recipe owner via a normal SELECT.
      //   • likes   — SELECT is restricted to the current user's own rows
      //     (user_id = auth.uid()), so counting others' likes on my recipes
      //     always returns 0 from the client.
      //
      // The RPC function `get_recipe_activity_counts` runs SECURITY DEFINER
      // (bypasses RLS) and returns only aggregate counts — no raw rows leak.
      // SQL: supabase_migration_activity_counts.sql
      let theirCopiedCount = 0
      let theirLikedCount  = 0
      const { data: activityData } = await supabase
        .rpc('get_recipe_activity_counts', { p_user_id: userId })
      if (activityData && activityData.length > 0) {
        theirCopiedCount = Number(activityData[0].their_copied_count) || 0
        theirLikedCount  = Number(activityData[0].their_liked_count)  || 0
      }

      setStats({
        totalCount,
        publicCount:      publicCount      || 0,
        myCopiedCount:    myCopiedCount    || 0,
        myLikedCount:     myLikedCount     || 0,
        theirCopiedCount,
        theirLikedCount,
      })
    }
    fetchStats()
  }, [session.user.id])

  /* ── Debounced username uniqueness check ────────────────────────────────── */
  useEffect(() => {
    const trimmed = newUsername.trim()

    // No check needed if field is empty, unchanged, or too short
    if (!trimmed || trimmed === username) {
      setUsernameStatus(null)
      return
    }
    if (trimmed.length < 3 || trimmed.length > 20) {
      setUsernameStatus('invalid')
      return
    }
    if (!USERNAME_RE.test(trimmed)) {
      setUsernameStatus('invalid')
      return
    }

    setUsernameStatus('checking')
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', trimmed)
        .maybeSingle()
      setUsernameStatus(data ? 'taken' : 'available')
    }, 400)
    return () => clearTimeout(t)
  }, [newUsername, username])

  /* ── Save username ──────────────────────────────────────────────────────── */
  const trimmedUsername = newUsername.trim()
  async function handleUsernameSubmit(e) {
    e.preventDefault()
    if (usernameLoading) return
    setUsernameError(null)

    // Tell the user what to fix instead of silently disabling the button
    if (!trimmedUsername) {
      setUsernameError(t('profile.err.enterUsername'))
      return
    }
    if (trimmedUsername === username) {
      setUsernameError(t('profile.err.sameUsername'))
      return
    }
    if (usernameStatus === 'invalid') {
      setUsernameError(t('profile.err.invalidUsername'))
      return
    }
    if (usernameStatus === 'taken') {
      setUsernameError(t('profile.err.takenUsername'))
      return
    }
    if (usernameStatus !== 'available') {
      setUsernameError(t('profile.err.stillChecking'))
      return
    }

    setUsernameLoading(true)
    try {
      const { error: profileErr } = await supabase
        .from('profiles')
        .update({ username: trimmedUsername })
        .eq('id', session.user.id)
      if (profileErr) throw profileErr

      // Keep user_metadata in sync
      await supabase.auth.updateUser({ data: { username: trimmedUsername } })

      setUsernameSaved(true)
      setUsernameOpen(false)
      onToast?.(translate('profile.usernameSaved'))
      setUsernameStatus(null)
      onUsernameChange(trimmedUsername)
      setTimeout(() => setUsernameSaved(false), 3000)
    } catch (err) {
      setUsernameError(err.message || t('profile.err.saveUsername'))
    } finally {
      setUsernameLoading(false)
    }
  }

  /* ── Update password ────────────────────────────────────────────────────── */
  async function handlePasswordSubmit(e) {
    e.preventDefault()
    setPasswordError(null)

    if (!newPassword) {
      setPasswordError(t('profile.err.enterPassword'))
      return
    }
    if (!confirmPassword) {
      setPasswordError(t('profile.err.confirmPassword'))
      return
    }

    if (newPassword.length < 8) {
      setPasswordError(t('profile.err.shortPassword'))
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t('profile.err.mismatch'))
      return
    }

    setPasswordLoading(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setPasswordLoading(false)

    if (error) {
      setPasswordError(error.message || t('profile.err.updatePassword'))
    } else {
      setNewPassword('')
      setConfirmPassword('')
      setPasswordOpen(false)
      onToast?.(translate('profile.passwordUpdated'))
    }
  }

  /* ── Delete account: server function removes everything, then we sign out locally ── */
  function closeDelete() {
    if (deleting) return
    setDeleteOpen(false); setDeleteText(''); setDeleteError('')
  }
  async function handleDeleteAccount() {
    if (deleting) return
    // Never disabled: check the typed word on tap and say what's missing.
    if (deleteText.trim().toUpperCase() !== 'DELETE') { setDeleteError(t('profile.deleteTypeError')); return }
    setDeleting(true); setDeleteError('')
    const { error } = await supabase.rpc('delete_my_account')
    if (error) {
      console.error('Delete account failed:', error)
      setDeleteError(t('profile.deleteError'))
      setDeleting(false)
      return
    }
    try { sessionStorage.setItem('sazon_account_deleted', '1') } catch { /* ignore */ }
    await supabase.auth.signOut({ scope: 'local' })   // account no longer exists server-side
  }

  /* ── Change interface language (saved on the profile) ───────────────────── */
  async function handleLanguageChange(code) {
    if (code === lang || languageSaving) return
    const previous = lang
    setLang(code)                       // apply immediately
    setLanguageSaving(true)
    const { error } = await supabase
      .from('profiles').update({ language: code }).eq('id', session.user.id)
    setLanguageSaving(false)
    if (error) {
      setLang(previous)                 // couldn't persist → roll back
      onToast?.(translate('profile.languageError'), 'error')
    } else {
      onToast?.(translate('profile.languageSaved'))   // new language is already active
    }
  }

  /* ── Username status hint ───────────────────────────────────────────────── */
  function UsernameHint() {
    if (usernameSaved) return (
      <p style={{ marginTop: 6, fontSize: '0.8rem', fontFamily: 'var(--font-body)', color: 'var(--success-text-soft)' }}>
        {t('profile.usernameSaved')}
      </p>
    )
    if (!usernameStatus) return null
    const map = {
      checking:  { color: 'var(--text-tertiary)', text: t('profile.checking') },
      available: { color: 'var(--success-text-soft)',              text: t('profile.available') },
      taken:     { color: 'var(--danger-text)',              text: t('profile.taken') },
      invalid:   { color: 'var(--danger-text)',              text: t('profile.invalid') },
    }
    const { color, text } = map[usernameStatus]
    return (
      <p style={{ marginTop: 6, fontSize: '0.8rem', fontFamily: 'var(--font-body)', color }}>
        {text}
      </p>
    )
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--cream)' }}>

      {/* ── Nav ── */}
      <div
        style={{ background: 'var(--cream)' }}
        className="
          px-5 py-[14px] flex items-center justify-between sticky top-0 z-10
          lg:w-screen lg:-ml-[max(0px,calc((100vw-1400px)/2))]
          lg:pl-[max(40px,calc((100vw-1400px)/2+40px))]
          lg:pr-[max(40px,calc((100vw-1400px)/2+40px))]
        "
      >
        <button onClick={onBack} style={{
          background: 'none', border: 'none', cursor: 'pointer',
          fontFamily: 'var(--font-body)', fontSize: '1.1rem', fontWeight: 600,
          color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6, padding: 0,
        }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            aria-hidden="true">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          {t('profile.back')}
        </button>
      </div>

      {/* ── Stats card ── */}
      {/* Desktop: 3-column page — stats take two columns, language + appearance the third */}
      <div className="mx-4 mt-4 lg:mx-10 flex flex-col gap-3 lg:grid lg:grid-cols-3">

      <div className="lg:col-span-2 flex flex-col" style={card}>
        <div style={sectionLabel}>{t('profile.yourProfile')}</div>

        {/* Username display + account links on the right */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2" style={{ marginBottom: 20 }}>
        <h1
          className="text-[1.5rem] md:text-[1.8rem]"
          style={{
            fontFamily: 'var(--font-display)', fontWeight: 400,
            color: 'var(--text-primary)', lineHeight: 1.15,
            letterSpacing: '-0.01em', margin: 0,
          }}
        >@{username}</h1>
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          {username && onOpenUserPage && (
            <button type="button" style={linkBtn} onClick={() => onOpenUserPage(username)}>{t('profile.viewMyPage')}</button>
          )}
          {username && (
            <button type="button" style={linkBtn} onClick={() => setEditPageOpen(true)}>{t('profile.editPublicPage')}</button>
          )}
          <button type="button" style={linkBtn}
            onClick={() => { setNewUsername(username || ''); setUsernameError(null); setUsernameStatus(null); setUsernameOpen(true) }}
          >{t('profile.changeUsername')}</button>
          {hasPassword && (
            <button type="button" style={linkBtn}
              onClick={() => { setNewPassword(''); setConfirmPassword(''); setPasswordError(null); setPasswordOpen(true) }}
            >{t('profile.changePassword')}</button>
          )}
        </div>
        </div>

        {/* Divider */}
        <div style={{ height: 1, background: 'var(--border-soft)', margin: '4px 0 18px' }} />

        {/* My stats + others' activity: stacked on mobile, side by side on desktop */}
        <div className="lg:flex-1 lg:grid lg:grid-cols-[2fr_1fr] lg:gap-x-8">
        <div className="flex flex-col">
        <div className="lg:min-h-[3.1em]" style={sectionLabel}>{t('profile.yourStats')}</div>
        <StatGrid items={[
          { value: stats.totalCount,    label: t('profile.totalRecipes') },
          { value: stats.publicCount,   label: t('profile.publicRecipes') },
          { value: stats.myCopiedCount, label: t('profile.recipesCopied') },
          { value: stats.myLikedCount,  label: t('profile.recipesLiked') },
        ]} />
        </div>

        {/* ── Others' activity ── */}
        <div className="lg:hidden" style={{ height: 1, background: 'var(--border-soft)', margin: '20px 0 18px' }} />
        <div className="flex flex-col">
        <div className="lg:min-h-[3.1em]" style={sectionLabel}>{t('profile.othersActivity')}</div>
        <StatGrid className="grid-cols-2 lg:grid-cols-1" items={[
          { value: stats.theirCopiedCount, label: t('profile.timesCopied') },
          { value: stats.theirLikedCount,  label: t('profile.timesLiked') },
        ]} />
        </div>
        </div>
      </div>

      {/* Language + appearance: third column on desktop */}
      <div className="flex flex-col gap-3">
      {/* ── Language card ── */}
      <div className="lg:flex-1" style={card}>
        <div style={sectionLabel}>{t('profile.language')}</div>
        <p style={{
          fontFamily: 'var(--font-body)', fontSize: '0.875rem', color: 'var(--text-secondary)',
          margin: '0 0 14px', lineHeight: 1.5,
        }}>{t('profile.languageHint')}</p>
        <div role="radiogroup" aria-label={t('profile.language')} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {LANGUAGES.map(l => {
            const active = l.code === lang
            return (
              <button
                key={l.code}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={languageSaving}
                onClick={() => handleLanguageChange(l.code)}
                style={{
                  padding: '8px 18px', borderRadius: 'var(--r-full)',
                  border: `1.5px solid ${active ? 'var(--green-primary)' : 'var(--border-soft)'}`,
                  background: active ? 'var(--green-primary)' : 'transparent',
                  color: active ? 'var(--on-primary)' : 'var(--text-primary)',
                  fontFamily: 'var(--font-body)', fontSize: '0.88rem', fontWeight: 500,
                  cursor: languageSaving ? 'default' : 'pointer',
                  transition: 'background 150ms, color 150ms, border-color 150ms',
                }}
              >{l.label}</button>
            )
          })}
        </div>
      </div>

      {/* ── AI ingredient organising (per device) ── */}
      <div className="lg:flex-1" style={card}>
        <div style={sectionLabel}>{t('profile.ai')}</div>
        <p style={{
          fontFamily: 'var(--font-body)', fontSize: '0.875rem', color: 'var(--text-secondary)',
          margin: '0 0 14px', lineHeight: 1.5,
        }}>{t('profile.aiHint', { limit: AI_DAILY_LIMIT })}</p>
        <div role="radiogroup" aria-label={t('profile.ai')} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {[true, false].map(on => {
            const active = aiOn === on
            return (
              <button
                key={String(on)} type="button" role="radio" aria-checked={active}
                onClick={() => { setAiConsent(on ? 'yes' : 'no'); setAiOn(on) }}
                style={{
                  padding: '8px 18px', borderRadius: 'var(--r-full)',
                  border: `1.5px solid ${active ? 'var(--green-primary)' : 'var(--border-soft)'}`,
                  background: active ? 'var(--green-primary)' : 'transparent',
                  color: active ? 'var(--on-primary)' : 'var(--text-primary)',
                  fontFamily: 'var(--font-body)', fontSize: '0.88rem', fontWeight: 500, cursor: 'pointer',
                  transition: 'background 150ms, color 150ms, border-color 150ms',
                }}
              >{on ? t('profile.aiOn') : t('profile.aiOff')}</button>
            )
          })}
        </div>
      </div>

      {/* ── Appearance card ── */}
      <div className="lg:flex-1" style={card}>
        <div style={sectionLabel}>{t('profile.appearance')}</div>
        <p style={{
          fontFamily: 'var(--font-body)', fontSize: '0.875rem', color: 'var(--text-secondary)',
          margin: '0 0 14px', lineHeight: 1.5,
        }}>{t('profile.appearanceHint')}</p>
        <div role="radiogroup" aria-label={t('profile.appearance')} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {['light', 'dark', 'auto'].map(mode => {
            const active = themePref === mode
            return (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => { setThemePref(mode); setThemePrefState(mode) }}
                style={{
                  padding: '8px 18px', borderRadius: 'var(--r-full)',
                  border: `1.5px solid ${active ? 'var(--green-primary)' : 'var(--border-soft)'}`,
                  background: active ? 'var(--green-primary)' : 'transparent',
                  color: active ? 'var(--on-primary)' : 'var(--text-primary)',
                  fontFamily: 'var(--font-body)', fontSize: '0.88rem', fontWeight: 500, cursor: 'pointer',
                  transition: 'background 150ms, color 150ms, border-color 150ms',
                }}
              >{t('profile.theme.' + mode)}</button>
            )
          })}
        </div>
      </div>

      </div>

      {/* ── Help & support ── */}
      <div className={isAdmin ? '' : 'lg:col-span-2'} style={card}>
        <div style={sectionLabel}>{t('profile.support')}</div>
        <p style={{
          fontFamily: 'var(--font-body)', fontSize: '0.875rem', color: 'var(--text-secondary)',
          margin: '0 0 14px', lineHeight: 1.5,
        }}>{t('profile.supportHint')}</p>
        <a
          href="mailto:support@misazon.app"
          style={{
            ...GLASS, display: 'inline-block', textDecoration: 'none',
            borderRadius: 'var(--r-full)', fontFamily: 'var(--font-body)',
            fontSize: '0.9rem', fontWeight: 500, padding: '10px 22px', color: 'var(--text-primary)',
          }}
        >{t('profile.contactSupport')} · support@misazon.app</a>
      </div>

      {/* ── Blocked users ── */}
      <div style={card}>
        <div style={sectionLabel}>{t('profile.blocked')}</div>
        <p style={{
          fontFamily: 'var(--font-body)', fontSize: '0.875rem', color: 'var(--text-secondary)',
          margin: '0 0 14px', lineHeight: 1.5,
        }}>{t('profile.blockedHint')}</p>
        <button type="button" onClick={() => setBlockedOpen(true)} style={{
          ...GLASS, borderRadius: 'var(--r-full)', fontFamily: 'var(--font-body)',
          fontSize: '0.9rem', fontWeight: 500, padding: '10px 22px', color: 'var(--text-primary)', cursor: 'pointer',
        }}>{t('profile.manageBlocked')}</button>
      </div>

      {/* ── Owner-only: app dashboard (shown only when the database says this account is an admin) ── */}
      {isAdmin && (
        <div style={card}>
          <div style={sectionLabel}>Admin</div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: adminEntryHidden ? 0 : 14 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-primary)' }}>Show admin shortcut</div>
              <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                Turn off to hide the dashboard shortcut (useful for screenshots). Only on this device.
              </div>
            </div>
            <button
              type="button" role="switch" aria-checked={!adminEntryHidden}
              aria-label="Show admin shortcut" onClick={onToggleAdminEntry}
              style={{
                flex: '0 0 auto', width: 46, height: 28, borderRadius: 999, border: 'none', padding: 3, cursor: 'pointer',
                background: adminEntryHidden ? 'var(--border-soft)' : 'var(--green-primary)',
                display: 'flex', justifyContent: adminEntryHidden ? 'flex-start' : 'flex-end', transition: 'background 150ms',
              }}
            >
              <span style={{ width: 22, height: 22, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.25)' }} />
            </button>
          </div>
          {!adminEntryHidden && <button
            onClick={onOpenAdmin}
            style={{
              background: 'var(--green-primary)', color: 'var(--on-primary)', border: 'none',
              borderRadius: 'var(--r-full)', fontFamily: 'var(--font-body)',
              fontSize: '0.9rem', fontWeight: 500, padding: '10px 22px', cursor: 'pointer',
            }}
          >
            Admin Dashboard
            {adminNewCount > 0 && (
              <span style={{
                marginLeft: 10, background: 'var(--cream)', color: 'var(--text-primary)', borderRadius: 999,
                fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px',
              }}>{adminNewCount} new</span>
            )}
          </button>}
        </div>
      )}

      {/* ── Sign out ── */}
      <div style={card}>
        <div style={sectionLabel}>{t('profile.account')}</div>
        <button
          onClick={onSignOut}
          style={{
            background: 'none', border: '1.5px solid var(--border-soft)',
            borderRadius: 'var(--r-full)', fontFamily: 'var(--font-body)',
            fontSize: '0.9rem', fontWeight: 500, padding: '10px 22px',
            cursor: 'pointer', color: 'var(--text-secondary)',
            transition: 'border-color 150ms, color 150ms',
          }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--green-primary)'; e.currentTarget.style.color = 'var(--text-primary)' }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-soft)'; e.currentTarget.style.color = 'var(--text-secondary)' }}
        >
          {t('profile.signOut')}
        </button>
        <button
          onClick={() => setDeleteOpen(true)}
          style={{
            background: 'none', border: '1.5px solid var(--danger-border)',
            borderRadius: 'var(--r-full)', fontFamily: 'var(--font-body)',
            fontSize: '0.9rem', fontWeight: 500, padding: '10px 22px',
            cursor: 'pointer', color: 'var(--danger-text)', marginLeft: 12, marginTop: 0,
            transition: 'background 150ms',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'var(--danger-bg)' }}
          onMouseLeave={e => { e.currentTarget.style.background = 'none' }}
        >
          {t('profile.deleteAccount')}
        </button>
      </div>
      </div>

      {/* ── Legal links ── */}
      <p className="mx-4 mt-6 mb-10 lg:mx-10" style={{ fontFamily: 'var(--font-body)', fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>
        <a href="/privacy" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit' }}>{t('legal.privacy')}</a>
        {' · '}
        <a href="/terms" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit' }}>{t('legal.terms')}</a>
      </p>

      {/* ── Change-username dialog (bottom sheet on phones) ── */}
      <GlassDialog solid open={usernameOpen} onClose={() => setUsernameOpen(false)} label={t('profile.changeUsername')} maxWidth={400}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', color: 'var(--text-primary)', marginBottom: 16 }}>
          {t('profile.changeUsername')}
        </div>
        <form onSubmit={handleUsernameSubmit} noValidate>
          {usernameError && <div style={errBlock}>{usernameError}</div>}
          <div style={{ marginBottom: 18 }}>
            <label style={lbl}>{t('profile.newUsername')}</label>
            <input
              type="text"
              autoFocus
              value={newUsername}
              onChange={e => { setNewUsername(e.target.value); setUsernameError(null) }}
              placeholder={t('profile.usernamePlaceholder')}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              style={inp}
              onFocus={focus}
              onBlur={blur}
            />
            <UsernameHint />
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={() => setUsernameOpen(false)}
              style={{
                background: 'transparent', border: '1.5px solid var(--border-soft)', color: 'var(--text-primary)',
                borderRadius: 'var(--r-full)', padding: '10px 22px', fontFamily: 'var(--font-body)',
                fontSize: '0.9rem', fontWeight: 500, cursor: 'pointer',
              }}
            >{t('col.cancel')}</button>
            <button
              type="submit"
              disabled={usernameLoading}
              style={{ ...btnHug, opacity: usernameLoading ? 0.7 : 1, cursor: usernameLoading ? 'default' : 'pointer' }}
            >
              {usernameLoading ? t('profile.saving') : t('profile.saveUsername')}
            </button>
          </div>
        </form>
      </GlassDialog>

      {/* ── Change-password dialog (only for accounts that have a password; Google-only accounts don't) ── */}
      {hasPassword && (
      <GlassDialog solid open={passwordOpen} onClose={() => setPasswordOpen(false)} label={t('profile.changePassword')} maxWidth={400}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', color: 'var(--text-primary)', marginBottom: 16 }}>
          {t('profile.changePassword')}
        </div>
        <form onSubmit={handlePasswordSubmit} noValidate>
          {passwordError && <div style={errBlock}>{passwordError}</div>}
          <div style={{ marginBottom: 14 }}>
            <PasswordField
              label={t('profile.newPassword')}
              value={newPassword}
              onChange={e => { setNewPassword(e.target.value); setPasswordError(null) }}
              autoComplete="new-password"
            />
          </div>
          <div style={{ marginBottom: 18 }}>
            <PasswordField
              label={t('profile.confirmPassword')}
              value={confirmPassword}
              onChange={e => { setConfirmPassword(e.target.value); setPasswordError(null) }}
              autoComplete="new-password"
            />
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={() => setPasswordOpen(false)}
              style={{
                background: 'transparent', border: '1.5px solid var(--border-soft)', color: 'var(--text-primary)',
                borderRadius: 'var(--r-full)', padding: '10px 22px', fontFamily: 'var(--font-body)',
                fontSize: '0.9rem', fontWeight: 500, cursor: 'pointer',
              }}
            >{t('col.cancel')}</button>
            <button
              type="submit"
              disabled={passwordLoading}
              style={{ ...btnHug, opacity: passwordLoading ? 0.7 : 1, cursor: passwordLoading ? 'default' : 'pointer' }}
            >
              {passwordLoading ? t('profile.updating') : t('profile.updatePassword')}
            </button>
          </div>
        </form>
      </GlassDialog>
      )}

      {/* ── Delete-account confirmation modal ── */}
      {deleteOpen && (
        <div
          onClick={closeDelete}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
        >
          <div
            role="alertdialog" aria-modal="true" aria-labelledby="delete-title"
            onClick={e => e.stopPropagation()}
            onKeyDown={e => { if (e.key === 'Escape') closeDelete() }}
            style={{ background: 'var(--cream)', borderRadius: 16, padding: '26px 24px', width: 'min(420px, 100%)', boxShadow: '0 8px 40px rgba(0,0,0,0.2)' }}
          >
            <div id="delete-title" style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', color: 'var(--danger-text)', marginBottom: 10 }}>
              {t('profile.deleteTitle')}
            </div>
            <p style={{ margin: '0 0 10px', fontFamily: 'var(--font-body)', fontSize: '0.9rem', lineHeight: 1.55, color: 'var(--text-primary)' }}>
              {t('profile.deleteBody')}
            </p>
            <p style={{ margin: '0 0 16px', fontFamily: 'var(--font-body)', fontSize: '0.9rem', lineHeight: 1.55, fontWeight: 600, color: 'var(--danger-text)' }}>
              {t('profile.deleteWarning')}
            </p>
            <label style={{ display: 'block', fontFamily: 'var(--font-body)', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 6 }}>
              {t('profile.deleteTypeLabel')}
            </label>
            <input
              autoFocus value={deleteText} onChange={e => { setDeleteText(e.target.value); setDeleteError('') }}
              placeholder="DELETE" autoComplete="off" autoCapitalize="characters" spellCheck={false}
              style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 8, border: '1.5px solid var(--border-soft)', background: 'var(--surface)', fontFamily: 'var(--font-body)', fontSize: '1rem', outline: 'none', marginBottom: 14 }}
            />
            {deleteError && <div style={{ ...errBlock, marginBottom: 14 }}>{deleteError}</div>}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button
                onClick={closeDelete} disabled={deleting}
                style={{ background: 'none', border: '1.5px solid var(--border-soft)', borderRadius: 'var(--r-full)', padding: '10px 20px', fontFamily: 'var(--font-body)', fontSize: '0.88rem', fontWeight: 500, color: 'var(--text-secondary)', cursor: deleting ? 'default' : 'pointer' }}
              >{t('col.cancel')}</button>
              <button
                onClick={handleDeleteAccount}
                style={{
                  background: 'var(--danger-text)', color: 'var(--on-danger)', border: 'none', borderRadius: 'var(--r-full)',
                  padding: '10px 20px', fontFamily: 'var(--font-body)', fontSize: '0.88rem', fontWeight: 600,
                  opacity: deleting ? 0.7 : 1, cursor: 'pointer',
                }}
              >{deleting ? t('profile.deleting') : t('profile.deleteConfirm')}</button>
            </div>
          </div>
        </div>
      )}

      {blockedOpen && (
        <BlockedUsersDialog userId={session.user.id} onClose={() => setBlockedOpen(false)} onToast={onToast} />
      )}

      {editPageOpen && (
        <EditUserPageModal
          userId={session.user.id}
          username={username}
          onClose={() => setEditPageOpen(false)}
          onSaved={() => onToast?.(t('userPage.editDialog.savedToast'))}
        />
      )}

    </div>
  )
}
