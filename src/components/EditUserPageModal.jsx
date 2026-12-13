import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabase'
import { useI18n } from '../i18n'
import GlassDialog from './GlassDialog'
import UserAvatar from './UserAvatar'
import { uploadToR2 } from '../utils/uploadToR2'
import { snapshotFile } from '../utils/compressImage'
import { cropAvatar } from '../utils/cropAvatar'
import { LIMITS, charLen, cleanText, normalizeWebsite } from '../utils/userPageFields'

/* ─────────────────────────────────────────────────────────────────────────────
   EditUserPageModal — the owner edits their public page (public switch, avatar, display name, bio,
   location, one link). Used from the page itself and from Profile & settings.

   • Every optional field starts empty and is only filled when the person types or picks it.
   • Save is never disabled (docs/design/DESIGN.md → "Buttons are never disabled"): it validates on tap
     and shows a specific red message under the field that needs attention; the message clears as the
     person edits that field.
   • Pass `initial` (the row from get_user_page) to open instantly; without it the dialog loads it.
   ───────────────────────────────────────────────────────────────────────────── */

const ERR = '#B3261E'

const inputStyle = {
  width: '100%', boxSizing: 'border-box', background: 'var(--surface)',
  border: '1.5px solid var(--border)', borderRadius: 8, outline: 'none',
  fontFamily: 'var(--font-body)', fontSize: '1rem', color: 'var(--text-primary)',
  padding: '10px 14px', transition: 'border-color 180ms',
}
const labelStyle = {
  display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8,
  fontSize: '0.68rem', fontWeight: 500, letterSpacing: '0.08em', textTransform: 'uppercase',
  color: 'var(--text-secondary)', marginBottom: 6, fontFamily: 'var(--font-body)',
}
const optionalStyle = { textTransform: 'none', letterSpacing: 0, fontWeight: 400, color: 'var(--text-tertiary)' }
const errStyle = { color: ERR, fontFamily: 'var(--font-body)', fontSize: '0.8rem', lineHeight: 1.4, margin: '6px 0 0' }
const linkBtn = {
  background: 'none', border: 'none', padding: 0, cursor: 'pointer',
  fontFamily: 'var(--font-body)', fontSize: '0.85rem', fontWeight: 500,
  color: 'var(--text-secondary)', textDecoration: 'underline', textUnderlineOffset: 3,
}
const focusOn  = e => { e.target.style.borderColor = 'var(--border-focus)' }
const focusOff = e => { e.target.style.borderColor = 'var(--border)' }

function Field({ id, label, optional, counter, error, children }) {
  const { t } = useI18n()
  return (
    <div style={{ marginBottom: 18 }}>
      <label htmlFor={id} style={labelStyle}>
        <span>{label}{optional && <span style={{ ...optionalStyle, marginLeft: 6 }}>· {t('userPage.editDialog.optional')}</span>}</span>
        {counter}
      </label>
      {children}
      {error && <p role="alert" style={errStyle}>{error}</p>}
    </div>
  )
}

export default function EditUserPageModal({ userId, username, initial = null, onClose, onSaved }) {
  const { t } = useI18n()
  const [loaded, setLoaded]       = useState(!!initial)
  const [isPublic, setIsPublic]   = useState(initial ? initial.is_public !== false : true)
  const [displayName, setDisplayName] = useState(initial?.display_name || '')
  const [bio, setBio]             = useState(initial?.bio || '')
  const [location, setLocation]   = useState(initial?.location || '')
  const [website, setWebsite]     = useState(initial?.website_url || '')
  // avatar: url = what is saved now, blob = a newly picked (already cropped) photo not uploaded yet
  const [avatarUrl, setAvatarUrl] = useState(initial?.avatar_url || null)
  const [avatarBlob, setAvatarBlob] = useState(null)
  const [avatarPreview, setAvatarPreview] = useState(null)
  const [errors, setErrors]       = useState({})
  const [saving, setSaving]       = useState(false)
  const savingRef = useRef(false)
  const fileRef   = useRef(null)

  // Opened without the page data (from Profile & settings): load it
  useEffect(() => {
    if (initial) return
    let cancelled = false
    supabase.rpc('get_user_page', { p_username: username }).then(({ data }) => {
      if (cancelled) return
      const row = Array.isArray(data) ? data[0] : null
      if (row) {
        setIsPublic(row.is_public !== false)
        setDisplayName(row.display_name || '')
        setBio(row.bio || '')
        setLocation(row.location || '')
        setWebsite(row.website_url || '')
        setAvatarUrl(row.avatar_url || null)
      }
      setLoaded(true)
    })
    return () => { cancelled = true }
  }, [initial, username])

  // Free the preview's object URL when it is replaced or the dialog closes
  useEffect(() => () => { if (avatarPreview) URL.revokeObjectURL(avatarPreview) }, [avatarPreview])

  const clearErr = key => setErrors(prev => (prev[key] || prev.save ? { ...prev, [key]: undefined, save: undefined } : prev))

  async function onPickPhoto(e) {
    const file = e.target.files?.[0]
    e.target.value = ''   // lets the same file be picked again later
    if (!file) return
    clearErr('photo')
    try {
      const snap = await snapshotFile(file)
      const blob = await cropAvatar(snap, 512)
      setAvatarBlob(blob)
      setAvatarPreview(URL.createObjectURL(blob))
    } catch {
      setErrors(prev => ({ ...prev, photo: t('userPage.editDialog.errPhoto') }))
    }
  }

  function removePhoto() {
    clearErr('photo')
    setAvatarBlob(null)
    setAvatarPreview(null)
    setAvatarUrl(null)
  }

  async function handleSave() {
    if (savingRef.current) return   // ignore repeat taps while a save is running
    const next = {}
    if (charLen(displayName.trim()) > LIMITS.displayName) next.name = t('userPage.editDialog.errName')
    if (charLen(bio.trim()) > LIMITS.bio) next.bio = t('userPage.editDialog.errBio')
    if (charLen(location.trim()) > LIMITS.location) next.location = t('userPage.editDialog.errLocation')
    const site = normalizeWebsite(website)
    if (site.error) next.website = t(site.error === 'long' ? 'userPage.editDialog.errWebsiteLong' : 'userPage.editDialog.errWebsite')
    setErrors(next)
    if (Object.keys(next).length) return

    savingRef.current = true
    setSaving(true)
    try {
      let finalAvatar = avatarUrl
      if (avatarBlob) {
        try {
          finalAvatar = await uploadToR2(avatarBlob, `avatar_${userId}`)
        } catch {
          setErrors({ photo: t('userPage.editDialog.errUpload') })
          return
        }
      }
      const row = {
        user_id: userId,
        is_public: isPublic,
        display_name: cleanText(displayName),
        bio: cleanText(bio),
        avatar_url: finalAvatar || null,
        location: cleanText(location),
        website_url: site.url || null,
        updated_at: new Date().toISOString(),
      }
      const { error } = await supabase.from('user_pages').upsert(row, { onConflict: 'user_id' })
      if (error) { setErrors({ save: t('userPage.editDialog.errSave') }); return }
      onSaved?.(row)
      onClose()
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const hasAvatar = !!(avatarPreview || avatarUrl)
  const bioLen = charLen(bio.trim())

  return (
    <GlassDialog open onClose={onClose} label={t('userPage.editDialog.title')} maxWidth={480} solid>
      <h2 style={{
        fontFamily: 'var(--font-display)', fontWeight: 400, fontSize: '1.4rem', lineHeight: 1.2,
        letterSpacing: '-0.01em', color: 'var(--text-primary)', margin: '0 0 18px',
      }}>{t('userPage.editDialog.title')}</h2>

      {!loaded ? (
        <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.9rem', color: 'var(--text-secondary)', margin: '8px 0 24px' }}>
          {t('userPage.editDialog.loading')}
        </p>
      ) : (
        <>
          {/* Public switch */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, marginBottom: 20 }}>
            <div style={{ minWidth: 0 }}>
              <div id="up-public-label" style={{ fontFamily: 'var(--font-body)', fontSize: '0.95rem', fontWeight: 500, color: 'var(--text-primary)' }}>
                {t('userPage.editDialog.publicLabel')}
              </div>
              <div style={{ fontFamily: 'var(--font-body)', fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: 3 }}>
                {t('userPage.editDialog.publicHint')}
              </div>
            </div>
            <button
              type="button" role="switch" aria-checked={isPublic} aria-labelledby="up-public-label"
              onClick={() => setIsPublic(v => !v)}
              style={{
                flex: '0 0 auto', width: 46, height: 28, borderRadius: 999, border: 'none', padding: 3, cursor: 'pointer',
                background: isPublic ? 'var(--green-primary)' : 'var(--border-soft)',
                display: 'flex', justifyContent: isPublic ? 'flex-end' : 'flex-start', transition: 'background 150ms',
              }}
            ><span style={{ width: 22, height: 22, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.25)' }} /></button>
          </div>

          {/* Photo */}
          <div style={{ marginBottom: 18 }}>
            <div style={labelStyle}><span>{t('userPage.editDialog.photo')}<span style={{ ...optionalStyle, marginLeft: 6 }}>· {t('userPage.editDialog.optional')}</span></span></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <UserAvatar url={avatarPreview || avatarUrl} username={username} size={72} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
                <button type="button" onClick={() => fileRef.current?.click()} style={{
                  background: 'var(--surface)', border: '1.5px solid var(--border-soft)', borderRadius: 'var(--r-full)',
                  fontFamily: 'var(--font-body)', fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-primary)',
                  padding: '8px 16px', cursor: 'pointer',
                }}>{hasAvatar ? t('userPage.editDialog.changePhoto') : t('userPage.editDialog.addPhoto')}</button>
                {hasAvatar && <button type="button" onClick={removePhoto} style={linkBtn}>{t('userPage.editDialog.removePhoto')}</button>}
              </div>
              <input ref={fileRef} type="file" accept="image/*" onChange={onPickPhoto} style={{ display: 'none' }} />
            </div>
            {errors.photo
              ? <p role="alert" style={errStyle}>{errors.photo}</p>
              : <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.75rem', color: 'var(--text-tertiary)', margin: '8px 0 0' }}>{t('userPage.editDialog.photoHint')}</p>}
          </div>

          <Field id="up-name" label={t('userPage.editDialog.displayName')} optional error={errors.name}>
            <input
              id="up-name" type="text" value={displayName} autoComplete="off"
              placeholder={t('userPage.editDialog.displayNamePh')}
              onChange={e => { setDisplayName(e.target.value); clearErr('name') }}
              onFocus={focusOn} onBlur={focusOff} style={inputStyle}
            />
          </Field>

          <Field
            id="up-bio" label={t('userPage.editDialog.bio')} optional error={errors.bio}
            counter={<span style={{ ...optionalStyle, color: bioLen > LIMITS.bio ? ERR : 'var(--text-tertiary)', fontVariantNumeric: 'tabular-nums' }}>{bioLen}/{LIMITS.bio}</span>}
          >
            <textarea
              id="up-bio" rows={3} value={bio}
              placeholder={t('userPage.editDialog.bioPh')}
              onChange={e => { setBio(e.target.value); clearErr('bio') }}
              onFocus={focusOn} onBlur={focusOff}
              style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.5, minHeight: 78 }}
            />
          </Field>

          <Field id="up-location" label={t('userPage.editDialog.location')} optional error={errors.location}>
            <input
              id="up-location" type="text" value={location} autoComplete="off"
              placeholder={t('userPage.editDialog.locationPh')}
              onChange={e => { setLocation(e.target.value); clearErr('location') }}
              onFocus={focusOn} onBlur={focusOff} style={inputStyle}
            />
          </Field>

          <Field id="up-website" label={t('userPage.editDialog.website')} optional error={errors.website}>
            <input
              id="up-website" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false}
              value={website} autoComplete="off"
              placeholder={t('userPage.editDialog.websitePh')}
              onChange={e => { setWebsite(e.target.value); clearErr('website') }}
              onFocus={focusOn} onBlur={focusOff} style={inputStyle}
            />
          </Field>
        </>
      )}

      {errors.save && <p role="alert" style={{ ...errStyle, margin: '0 0 12px' }}>{errors.save}</p>}

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        {/* Never disabled: while saving it only dims, and handleSave ignores repeat taps */}
        <button type="button" onClick={handleSave} style={{
          background: 'var(--green-primary)', color: 'var(--on-primary)', border: 'none',
          borderRadius: 'var(--r-full)', fontFamily: 'var(--font-body)', fontSize: '0.9rem', fontWeight: 500,
          padding: '12px 28px', cursor: 'pointer', letterSpacing: '0.02em', opacity: saving ? 0.7 : 1,
        }}>{saving ? t('userPage.editDialog.saving') : t('userPage.editDialog.save')}</button>
        <button type="button" onClick={onClose} style={{
          background: 'none', border: 'none', cursor: 'pointer', padding: '12px 14px',
          fontFamily: 'var(--font-body)', fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-secondary)',
        }}>{t('userPage.cancel')}</button>
      </div>
    </GlassDialog>
  )
}
