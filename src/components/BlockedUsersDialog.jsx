import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabase'
import { useI18n } from '../i18n'
import GlassDialog from './GlassDialog'
import { markListDirty } from '../utils/listCache'

/* ─────────────────────────────────────────────────────────────────────────────
   BlockedUsersDialog — the people I have blocked (table blocked_users, shared with the iOS app),
   each with an Unblock button. Unblocking removes the row and marks the Browse lists stale, so their
   recipes are back in Explore / Liked the next time those lists load.
   Buttons are never disabled: a failed unblock shows a red message under that row.
   ───────────────────────────────────────────────────────────────────────────── */

const ERR = '#B3261E'

export default function BlockedUsersDialog({ userId, onClose, onToast }) {
  const { t } = useI18n()
  const [rows, setRows]   = useState(null)      // null = loading, [] = nobody blocked
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [busyId, setBusyId] = useState(null)
  const [rowError, setRowError] = useState({})  // blocked_id → message
  const busy = useRef(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data, error } = await supabase.from('blocked_users').select('blocked_id').eq('blocker_id', userId)
      if (cancelled) return
      if (error) { setLoadError(true); setRows([]); return }
      const ids = (data || []).map(r => r.blocked_id)
      let names = {}
      if (ids.length) {
        const { data: profs } = await supabase.from('profiles').select('id, username').in('id', ids)
        names = Object.fromEntries((profs || []).map(p => [p.id, p.username]))
      }
      if (cancelled) return
      setLoadError(false)
      setRows(ids.map(id => ({ id, username: names[id] || null }))
        .sort((a, b) => (a.username || '~').localeCompare(b.username || '~')))
    })()
    return () => { cancelled = true }
  }, [userId, reloadKey])

  function retry() { setRows(null); setLoadError(false); setReloadKey(k => k + 1) }

  async function unblock(row) {
    if (busy.current) return   // ignore repeat taps instead of disabling the button
    busy.current = true; setBusyId(row.id); setRowError(prev => ({ ...prev, [row.id]: undefined }))
    const { error } = await supabase.from('blocked_users').delete().eq('blocker_id', userId).eq('blocked_id', row.id)
    busy.current = false; setBusyId(null)
    if (error) { setRowError(prev => ({ ...prev, [row.id]: t('userPage.unblockError') })); return }
    markListDirty()   // their recipes come back to Explore / Liked on the next load
    setRows(prev => (prev || []).filter(r => r.id !== row.id))
    if (row.username) onToast?.(t('userPage.unblockedToast', { name: row.username }))
  }

  return (
    <GlassDialog open onClose={onClose} label={t('profile.blocked')} maxWidth={440} solid>
      <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 400, fontSize: '1.35rem', color: 'var(--text-primary)', margin: '0 0 8px', lineHeight: 1.2 }}>
        {t('profile.blocked')}
      </h2>
      <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: '0 0 16px' }}>
        {t('profile.blockedHint')}
      </p>

      {rows === null && (
        <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.9rem', color: 'var(--text-secondary)', margin: '8px 0 20px' }}>{t('browse.loading')}</p>
      )}

      {rows !== null && loadError && (
        <div style={{ margin: '4px 0 20px' }}>
          <p role="alert" style={{ color: ERR, fontFamily: 'var(--font-body)', fontSize: '0.85rem', margin: '0 0 10px' }}>{t('profile.blockedLoadError')}</p>
          <button type="button" onClick={retry} style={outlineBtn}>{t('userPage.retry')}</button>
        </div>
      )}

      {rows !== null && !loadError && rows.length === 0 && (
        <p style={{ fontFamily: 'var(--font-body)', fontSize: '0.9rem', color: 'var(--text-secondary)', margin: '8px 0 20px' }}>{t('profile.blockedEmpty')}</p>
      )}

      {rows !== null && rows.length > 0 && (
        <ul style={{ listStyle: 'none', margin: '0 0 18px', padding: 0 }}>
          {rows.map((row, i) => (
            <li key={row.id} style={{ padding: '12px 0', borderTop: i === 0 ? 'none' : '1px solid var(--border-soft)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <span style={{
                  fontFamily: 'var(--font-body)', fontSize: '0.95rem', fontWeight: 500, minWidth: 0, overflowWrap: 'anywhere',
                  color: row.username ? 'var(--text-primary)' : 'var(--text-tertiary)',
                }}>{row.username ? `@${row.username}` : t('profile.blockedUnknown')}</span>
                <button type="button" onClick={() => unblock(row)} style={{ ...outlineBtn, flexShrink: 0, opacity: busyId === row.id ? 0.7 : 1 }}>
                  {t('userPage.unblock')}
                </button>
              </div>
              {rowError[row.id] && (
                <p role="alert" style={{ color: ERR, fontFamily: 'var(--font-body)', fontSize: '0.8rem', lineHeight: 1.4, margin: '8px 0 0' }}>{rowError[row.id]}</p>
              )}
            </li>
          ))}
        </ul>
      )}

      <button type="button" onClick={onClose} style={{
        background: 'var(--green-primary)', color: 'var(--on-primary)', border: 'none', borderRadius: 'var(--r-full)',
        fontFamily: 'var(--font-body)', fontSize: '0.9rem', fontWeight: 500, padding: '11px 26px', cursor: 'pointer',
      }}>{t('profile.blockedDone')}</button>
    </GlassDialog>
  )
}

const outlineBtn = {
  background: 'transparent', color: 'var(--text-primary)', border: '1.5px solid var(--green-primary)',
  borderRadius: 'var(--r-full)', fontFamily: 'var(--font-body)', fontSize: '0.82rem', fontWeight: 500,
  padding: '8px 18px', cursor: 'pointer',
}
