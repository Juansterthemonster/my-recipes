import { useState } from 'react'
import { useI18n } from '../i18n'
import { parseIngredientText } from '../utils/parseIngredients'
import { parseStepsText } from '../utils/parseSteps'
import { splitRecipeText } from '../utils/splitRecipe'
import { getAiConsent, setAiConsent, parseIngredientsWithAI, AI_DAILY_LIMIT } from '../utils/aiPaste'

/* ─────────────────────────────────────────────────────────────────────────────
   PasteIngredientsModal
   Step 1: paste text (first time: ask permission to use AI).  Step 2: preview the parsed lines (amount / name /
   optional editable, lines removable).  onAdd receives
   [{ label, items: [{ name, amount, optional }] }].
   ───────────────────────────────────────────────────────────────────────────── */

export const field = {
  width: '100%', boxSizing: 'border-box', background: 'var(--surface)',
  border: '1.5px solid var(--border-soft)', borderRadius: 8,
  fontFamily: 'var(--font-body)', fontSize: '0.9rem', color: 'var(--text-primary)',
  padding: '8px 10px', outline: 'none',
}
export const primaryBtn = {
  background: 'var(--green-primary)', color: 'var(--on-primary)', border: 'none', borderRadius: 'var(--r-full)',
  fontFamily: 'var(--font-body)', fontSize: '0.85rem', fontWeight: 500, padding: '10px 20px', cursor: 'pointer',
}
export const ghostBtn = {
  background: 'none', color: 'var(--text-secondary)', border: '1.5px solid var(--border-soft)',
  borderRadius: 'var(--r-full)', fontFamily: 'var(--font-body)', fontSize: '0.85rem',
  fontWeight: 500, padding: '10px 20px', cursor: 'pointer',
}

export default function PasteIngredientsModal({ onAdd, onClose }) {
  const { t } = useI18n()
  const [text, setText]     = useState('')
  const [groups, setGroups] = useState(null)   // null = step 1
  const [extraSteps, setExtraSteps] = useState([])
  const [includeSteps, setIncludeSteps] = useState(true)
  const [consent, setConsent]       = useState(() => getAiConsent())   // 'yes' | 'no' | null (not asked yet)
  const [askConsent, setAskConsent] = useState(false)
  const [error, setError]     = useState('')
  const [busy, setBusy]             = useState(false)
  const [note, setNote]             = useState('')   // '' | 'ai' | 'limit' | 'error'  (shown in step 2)

  const count = groups ? groups.reduce((n, g) => n + g.items.length, 0) : 0
  const extraStepCount = includeSteps ? extraSteps.filter(s => s.trim()).length : 0

  function updateItem(gi, ii, patch) {
    setGroups(gs => gs.map((g, a) => a !== gi ? g : { ...g, items: g.items.map((it, b) => b !== ii ? it : { ...it, ...patch }) }))
  }
  function removeItem(gi, ii) {
    setGroups(gs => gs
      .map((g, a) => a !== gi ? g : { ...g, items: g.items.filter((_, b) => b !== ii) })
      .filter(g => g.items.length > 0))
  }
  function updateLabel(gi, label) {
    setGroups(gs => gs.map((g, a) => a !== gi ? g : { ...g, label }))
  }
  // Simple, instant split (no AI). Also what we fall back to whenever AI can't be used.
  function basicParse(why = '') {
    const whole = splitRecipeText(text)   // a whole recipe pasted: ingredients AND method, even without AI
    setGroups(parseIngredientText(whole ? whole.ingredients : text))
    setExtraSteps(whole ? parseStepsText(whole.method) : [])
    setIncludeSteps(!!whole)
    setNote(why)
  }
  // Smart paste: AI organises the text; any problem quietly falls back to the simple split.
  async function aiParse() {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { basicParse(); return }
    setBusy(true)
    try {
      const { groups: smart, steps: smartSteps } = await parseIngredientsWithAI(text)
      setBusy(false)
      if (smart.length || smartSteps.length) {
        setGroups(smart)
        setExtraSteps(smartSteps)
        setIncludeSteps(smartSteps.length > 0)
        setNote('ai')
      } else basicParse()
    } catch (e) {
      setBusy(false)
      console.warn('Smart paste fell back to the simple split:', e.code || e.message, e.detail || '')
      basicParse(e.code === 'limit' ? 'limit' : 'error')
    }
  }
  function handlePreview() {
    if (busy) return
    if (!text.trim()) { setError(t('paste.errorEmpty')); return }
    setError('')
    if (consent === 'yes') aiParse()
    else if (consent === 'no') basicParse()
    else setAskConsent(true)
  }
  function answerConsent(value) {
    setAiConsent(value); setConsent(value); setAskConsent(false)
    if (value === 'yes') aiParse(); else basicParse()
  }
  function handleAdd() {
    setError('')
    const cleaned = groups
      .map(g => ({ ...g, items: g.items.filter(it => it.name.trim() || it.amount.trim()) }))
      .filter(g => g.items.length > 0)
    const cleanedSteps = includeSteps ? extraSteps.map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean) : []
    if (cleaned.length || cleanedSteps.length) onAdd(cleaned, cleanedSteps)
    else setError(t('paste.errorNothing'))
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 100,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
      }}
    >
      <div
        role="dialog" aria-modal="true" aria-label={t('paste.title')}
        onClick={e => e.stopPropagation()}
        onKeyDown={e => { if (e.key === 'Escape') onClose() }}
        style={{
          background: 'var(--cream)', borderRadius: 16, padding: '24px 22px',
          width: 'min(600px, 100%)', maxHeight: '88vh', overflowY: 'auto',
          boxShadow: '0 8px 40px rgba(0,0,0,0.18)', display: 'flex', flexDirection: 'column', gap: 14,
        }}
      >
        <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', color: 'var(--text-primary)' }}>
          {t('paste.title')}
        </div>

        {!groups && askConsent ? (
          <>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', color: 'var(--text-primary)' }}>{t('paste.consentTitle')}</div>
            <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.55, color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>
              {t('paste.consentBody', { limit: AI_DAILY_LIMIT })}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => answerConsent('no')} style={ghostBtn}>{t('paste.consentNo')}</button>
              <button type="button" onClick={() => answerConsent('yes')} style={primaryBtn}>{t('paste.consentYes')}</button>
            </div>
          </>
        ) : !groups ? (
          <>
            <p style={{ margin: 0, fontSize: '0.85rem', lineHeight: 1.5, color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>
              {consent === 'yes' ? t('paste.hintAI') : t('paste.hint')}
            </p>
            <textarea
              autoFocus value={text} onChange={e => { setText(e.target.value); if (error) setError('') }}
              placeholder={t('paste.placeholder')} rows={9}
              style={{ ...field, resize: 'vertical', lineHeight: 1.6 }}
            />
            {consent === 'no' && (
              <button type="button" onClick={() => setAskConsent(true)} style={{
                alignSelf: 'flex-start', background: 'none', border: 'none', padding: 0, cursor: 'pointer',
                fontFamily: 'var(--font-body)', fontSize: '0.8rem', color: 'var(--text-secondary)',
                textDecoration: 'underline', textUnderlineOffset: 3,
              }}>{t('paste.turnOnAI')}</button>
            )}
            {error && (
              <p role="alert" style={{ margin: 0, fontSize: '0.8rem', lineHeight: 1.5, color: 'var(--danger-text)', fontFamily: 'var(--font-body)' }}>{error}</p>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" onClick={onClose} style={ghostBtn}>{t('paste.cancel')}</button>
              <button
                type="button" onClick={handlePreview}
                style={{ ...primaryBtn, opacity: busy ? 0.7 : 1, cursor: busy ? 'default' : 'pointer' }}
              >{busy ? t('paste.reading') : t('paste.preview')}</button>
            </div>
          </>
        ) : (
          <>
            <p style={{ margin: 0, fontSize: '0.85rem', lineHeight: 1.5, color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>
              {t('paste.reviewHint')}
            </p>
            {note && (
              <p role="status" style={{
                margin: 0, fontSize: '0.8rem', lineHeight: 1.5, fontFamily: 'var(--font-body)',
                color: note === 'ai' ? 'var(--text-secondary)' : 'var(--text-primary)',
                background: note === 'ai' ? 'transparent' : 'var(--green-tint)', borderRadius: 8,
                padding: note === 'ai' ? 0 : '8px 12px',
              }}>{t(`paste.note.${note}`, { limit: AI_DAILY_LIMIT })}</p>
            )}

            {count === 0 && extraStepCount === 0 && (
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>
                {t('paste.empty')}
              </p>
            )}

            {groups.map((g, gi) => (
              <div key={gi} style={{ background: 'var(--surface)', border: '1px solid var(--border-soft)', borderRadius: 12, padding: 12 }}>
                {g.label !== '' && (
                  <input
                    value={g.label} onChange={e => updateLabel(gi, e.target.value)}
                    aria-label={t('paste.group')} placeholder={t('paste.group')}
                    style={{ ...field, fontWeight: 600, marginBottom: 10 }}
                  />
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {g.items.map((it, ii) => (
                    <div key={ii}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <input
                          value={it.amount} onChange={e => updateItem(gi, ii, { amount: e.target.value })}
                          aria-label={t('paste.amount')} placeholder={t('paste.amount')}
                          style={{ ...field, flex: '0 0 32%', minWidth: 0 }}
                        />
                        <input
                          value={it.name} onChange={e => updateItem(gi, ii, { name: e.target.value })}
                          aria-label={t('paste.name')} placeholder={t('paste.name')}
                          style={{ ...field, flex: 1, minWidth: 0 }}
                        />
                        <button
                          type="button" onClick={() => removeItem(gi, ii)} aria-label={t('paste.remove')}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', fontSize: '1.2rem', lineHeight: 1, padding: '4px 6px' }}
                        >×</button>
                      </div>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 5, cursor: 'pointer' }}>
                        <input
                          type="checkbox" checked={it.optional}
                          onChange={e => updateItem(gi, ii, { optional: e.target.checked })}
                          style={{ width: 15, height: 15, accentColor: 'var(--green-primary)' }}
                        />
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>{t('paste.optional')}</span>
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {extraSteps.length > 0 && (
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border-soft)', borderRadius: 12, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox" checked={includeSteps} onChange={e => setIncludeSteps(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: 'var(--green-primary)' }}
                  />
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-body)' }}>
                    {t('paste.includeSteps', { count: extraSteps.length })}
                  </span>
                </label>
                {includeSteps && extraSteps.map((s, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <span style={{
                      flex: '0 0 24px', height: 24, borderRadius: '50%', background: 'var(--green-primary)', color: 'var(--on-primary)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 5,
                      fontSize: '0.72rem', fontWeight: 600, fontFamily: 'var(--font-body)',
                    }}>{i + 1}</span>
                    <textarea
                      value={s} onChange={e => setExtraSteps(ss => ss.map((v, a) => a === i ? e.target.value : v))}
                      rows={Math.min(4, Math.max(2, Math.ceil(s.length / 48)))}
                      aria-label={t('pasteSteps.stepN', { n: i + 1 })}
                      style={{ ...field, flex: 1, minWidth: 0, resize: 'vertical', lineHeight: 1.5 }}
                    />
                    <button
                      type="button" onClick={() => setExtraSteps(ss => ss.filter((_, a) => a !== i))}
                      aria-label={t('pasteSteps.remove')}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', fontSize: '1.2rem', lineHeight: 1, padding: '4px 6px' }}
                    >×</button>
                  </div>
                ))}
              </div>
            )}

            {error && (
              <p role="alert" style={{ margin: 0, fontSize: '0.8rem', lineHeight: 1.5, color: 'var(--danger-text)', fontFamily: 'var(--font-body)' }}>{error}</p>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => { setGroups(null); setExtraSteps([]); setNote('') }} style={ghostBtn}>{t('paste.back')}</button>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" onClick={onClose} style={ghostBtn}>{t('paste.cancel')}</button>
                <button
                  type="button" onClick={handleAdd}
                  style={primaryBtn}
                >{count && extraStepCount ? t('paste.addToRecipe') : extraStepCount ? t('pasteSteps.add', { count: extraStepCount }) : t('paste.add', { count })}</button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
