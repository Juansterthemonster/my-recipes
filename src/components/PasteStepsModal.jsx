import { useState } from 'react'
import { useI18n } from '../i18n'
import { parseStepsText } from '../utils/parseSteps'
import { parseIngredientText } from '../utils/parseIngredients'
import { splitRecipeText } from '../utils/splitRecipe'
import { getAiConsent, setAiConsent, parseStepsWithAI, AI_DAILY_LIMIT } from '../utils/aiPaste'
import { field, primaryBtn, ghostBtn } from './PasteIngredientsModal'

/* ─────────────────────────────────────────────────────────────────────────────
   PasteStepsModal — same flow as PasteIngredientsModal, for the method.
   Step 1: paste text (first time: ask permission to use AI).  Step 2: preview the steps (each one editable,
   removable, and joinable with the one before).  onAdd receives string[] — one entry per numbered step.
   AI first; the simple splitter in parseSteps.js is the fallback, so pasting always works.
   ───────────────────────────────────────────────────────────────────────────── */

const linkBtn = {
  background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'var(--font-body)',
  fontSize: '0.75rem', color: 'var(--text-secondary)', textDecoration: 'underline', textUnderlineOffset: 3,
}

export default function PasteStepsModal({ onAdd, onClose }) {
  const { t } = useI18n()
  const [text, setText]   = useState('')
  const [steps, setSteps] = useState(null)   // null = step 1
  const [extraGroups, setExtraGroups] = useState([])
  const [includeGroups, setIncludeGroups] = useState(true)
  const [consent, setConsent]       = useState(() => getAiConsent())
  const [askConsent, setAskConsent] = useState(false)
  const [error, setError]     = useState('')
  const [busy, setBusy]             = useState(false)
  const [note, setNote]             = useState('')   // '' | 'ai' | 'limit' | 'error'

  function basicParse(why = '') {
    const whole = splitRecipeText(text)   // a whole recipe pasted: method AND ingredients, even without AI
    setSteps(parseStepsText(whole ? whole.method : text))
    setExtraGroups(whole ? parseIngredientText(whole.ingredients) : [])
    setIncludeGroups(!!whole)
    setNote(why)
  }
  async function aiParse() {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { basicParse(); return }
    setBusy(true)
    try {
      const { steps: smart, groups: smartGroups } = await parseStepsWithAI(text)
      setBusy(false)
      if (smart.length || smartGroups.length) {
        setSteps(smart)
        setExtraGroups(smartGroups)
        setIncludeGroups(smartGroups.length > 0)
        setNote('ai')
      } else basicParse()
    } catch (e) {
      setBusy(false)
      console.warn('Smart paste (steps) fell back to the simple split:', e.code || e.message, e.detail || '')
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
  const update = (i, v) => setSteps(ss => ss.map((s, a) => a === i ? v : s))
  const remove = i => setSteps(ss => ss.filter((_, a) => a !== i))
  const joinWithPrev = i => setSteps(ss => ss.flatMap((s, a) => a === i ? [] : a === i - 1 ? [`${s.trim()} ${ss[i].trim()}`.trim()] : [s]))
  function handleAdd() {
    setError('')
    const cleaned = steps.map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean)
    const cleanedGroups = includeGroups
      ? extraGroups.map(g => ({ ...g, items: g.items.filter(it => it.name.trim() || it.amount.trim()) })).filter(g => g.items.length > 0)
      : []
    if (cleaned.length || cleanedGroups.length) onAdd(cleaned, cleanedGroups)
    else setError(t('paste.errorNothing'))
  }
  const count = steps ? steps.filter(s => s.trim()).length : 0
  const extraIngRawCount = extraGroups.reduce((n, g) => n + g.items.length, 0)
  const extraIngCount = includeGroups ? extraIngRawCount : 0

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 100,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
    }}>
      <div
        role="dialog" aria-modal="true" aria-label={t('pasteSteps.title')}
        onClick={e => e.stopPropagation()}
        onKeyDown={e => { if (e.key === 'Escape') onClose() }}
        style={{
          background: 'var(--cream)', borderRadius: 16, padding: '24px 22px',
          width: 'min(600px, 100%)', maxHeight: '88vh', overflowY: 'auto',
          boxShadow: '0 8px 40px rgba(0,0,0,0.18)', display: 'flex', flexDirection: 'column', gap: 14,
        }}
      >
        <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', color: 'var(--text-primary)' }}>{t('pasteSteps.title')}</div>

        {!steps && askConsent ? (
          <>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', color: 'var(--text-primary)' }}>{t('pasteSteps.consentTitle')}</div>
            <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.55, color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>
              {t('paste.consentBody', { limit: AI_DAILY_LIMIT })}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => answerConsent('no')} style={ghostBtn}>{t('paste.consentNo')}</button>
              <button type="button" onClick={() => answerConsent('yes')} style={primaryBtn}>{t('paste.consentYes')}</button>
            </div>
          </>
        ) : !steps ? (
          <>
            <p style={{ margin: 0, fontSize: '0.85rem', lineHeight: 1.5, color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>
              {consent === 'yes' ? t('pasteSteps.hintAI') : t('pasteSteps.hint')}
            </p>
            <textarea
              autoFocus value={text} onChange={e => { setText(e.target.value); if (error) setError('') }}
              placeholder={t('pasteSteps.placeholder')} rows={9}
              style={{ ...field, resize: 'vertical', lineHeight: 1.6 }}
            />
            {consent === 'no' && (
              <button type="button" onClick={() => setAskConsent(true)} style={{ ...linkBtn, alignSelf: 'flex-start', fontSize: '0.8rem' }}>{t('paste.turnOnAI')}</button>
            )}
            {error && (
              <p role="alert" style={{ margin: 0, fontSize: '0.8rem', lineHeight: 1.5, color: 'var(--danger-text)', fontFamily: 'var(--font-body)' }}>{error}</p>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" onClick={onClose} style={ghostBtn}>{t('paste.cancel')}</button>
              <button
                type="button" onClick={handlePreview}
                style={{ ...primaryBtn, opacity: busy ? 0.7 : 1, cursor: busy ? 'default' : 'pointer' }}
              >{busy ? t('pasteSteps.reading') : t('paste.preview')}</button>
            </div>
          </>
        ) : (
          <>
            <p style={{ margin: 0, fontSize: '0.85rem', lineHeight: 1.5, color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>
              {t('pasteSteps.reviewHint')}
            </p>
            {note && (
              <p role="status" style={{
                margin: 0, fontSize: '0.8rem', lineHeight: 1.5, fontFamily: 'var(--font-body)',
                color: note === 'ai' ? 'var(--text-secondary)' : 'var(--text-primary)',
                background: note === 'ai' ? 'transparent' : 'var(--green-tint)', borderRadius: 8,
                padding: note === 'ai' ? 0 : '8px 12px',
              }}>{t(`pasteSteps.note.${note}`, { limit: AI_DAILY_LIMIT })}</p>
            )}
            {steps.length === 0 && extraIngCount === 0 && (
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>{t('paste.empty')}</p>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {steps.map((s, i) => (
                <div key={i}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <span style={{
                      flex: '0 0 26px', height: 26, borderRadius: '50%', background: 'var(--green-primary)', color: 'var(--on-primary)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 5,
                      fontSize: '0.75rem', fontWeight: 600, fontFamily: 'var(--font-body)',
                    }}>{i + 1}</span>
                    <textarea
                      value={s} onChange={e => update(i, e.target.value)} rows={Math.min(6, Math.max(2, Math.ceil(s.length / 48)))}
                      aria-label={t('pasteSteps.stepN', { n: i + 1 })}
                      style={{ ...field, flex: 1, minWidth: 0, resize: 'vertical', lineHeight: 1.55 }}
                    />
                    <button
                      type="button" onClick={() => remove(i)} aria-label={t('pasteSteps.remove')}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', fontSize: '1.2rem', lineHeight: 1, padding: '6px 6px' }}
                    >×</button>
                  </div>
                  {i > 0 && (
                    <div style={{ paddingLeft: 36, marginTop: 4 }}>
                      <button type="button" onClick={() => joinWithPrev(i)} style={linkBtn}>{t('pasteSteps.join')}</button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {extraIngRawCount > 0 && (
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border-soft)', borderRadius: 12, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox" checked={includeGroups} onChange={e => setIncludeGroups(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: 'var(--green-primary)' }}
                  />
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-body)' }}>
                    {t('pasteSteps.includeIngredients', { count: extraIngRawCount })}
                  </span>
                </label>
                {includeGroups && extraGroups.map((g, gi) => (
                  <div key={gi} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {g.label !== '' && (
                      <input
                        value={g.label}
                        onChange={e => setExtraGroups(gs => gs.map((gr, a) => a === gi ? { ...gr, label: e.target.value } : gr))}
                        aria-label={t('paste.group')} placeholder={t('paste.group')}
                        style={{ ...field, fontWeight: 600 }}
                      />
                    )}
                    {g.items.map((it, ii) => (
                      <div key={ii} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <input
                          value={it.amount}
                          onChange={e => setExtraGroups(gs => gs.map((gr, a) => a !== gi ? gr : { ...gr, items: gr.items.map((x, b) => b === ii ? { ...x, amount: e.target.value } : x) }))}
                          aria-label={t('paste.amount')} placeholder={t('paste.amount')}
                          style={{ ...field, flex: '0 0 32%', minWidth: 0 }}
                        />
                        <input
                          value={it.name}
                          onChange={e => setExtraGroups(gs => gs.map((gr, a) => a !== gi ? gr : { ...gr, items: gr.items.map((x, b) => b === ii ? { ...x, name: e.target.value } : x) }))}
                          aria-label={t('paste.name')} placeholder={t('paste.name')}
                          style={{ ...field, flex: 1, minWidth: 0 }}
                        />
                        <button
                          type="button"
                          onClick={() => setExtraGroups(gs => gs.map((gr, a) => a !== gi ? gr : { ...gr, items: gr.items.filter((_, b) => b !== ii) }).filter(gr => gr.items.length > 0))}
                          aria-label={t('paste.remove')}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', fontSize: '1.2rem', lineHeight: 1, padding: '4px 6px' }}
                        >×</button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {error && (
              <p role="alert" style={{ margin: 0, fontSize: '0.8rem', lineHeight: 1.5, color: 'var(--danger-text)', fontFamily: 'var(--font-body)' }}>{error}</p>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => { setSteps(null); setExtraGroups([]); setNote('') }} style={ghostBtn}>{t('paste.back')}</button>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" onClick={onClose} style={ghostBtn}>{t('paste.cancel')}</button>
                <button
                  type="button" onClick={handleAdd}
                  style={primaryBtn}
                >{count && extraIngCount ? t('paste.addToRecipe') : extraIngCount ? t('paste.add', { count: extraIngCount }) : t('pasteSteps.add', { count })}</button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
