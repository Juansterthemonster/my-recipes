import React, { useState, useEffect, useRef } from 'react'
import { supabase } from '../supabase'
import MasonryGrid from './MasonryGrid'
import { getListCache, setListCache, beginListFetch } from '../utils/listCache'
import { sortRecipes, MY_SORTS, EXPLORE_SORTS, sortSession } from '../utils/sortRecipes'
import { TIME_FILTERS } from '../utils/timeFilters'
import { useI18n, tagLabel, translate } from '../i18n'
import CardImg from './CardImg'
import AuthorText from './AuthorText'
import CollectionEditModal from './CollectionEditModal'
import CollectionCoverPicker from './CollectionCoverPicker'
import { RecipeGridSkeleton, CollectionGridSkeleton } from './Skeletons'
import { BottomNav, BottomSheet, SheetRow, BOTTOM_NAV_CLEARANCE } from './MobileNav'
import { useIsPhone } from '../utils/useIsPhone'
import { GLASS } from '../utils/glass'
import { useTitleOverlay } from '../utils/useTitleOverlay'

/* ─── NAV ICONS ─────────────────────────────────────────────────────────────── */
// Profile: head + shoulders (sits inside a round button like search / filter)
function ProfileIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <circle cx="12" cy="8" r="4.2" />
      <path d="M3.8 21c0-4.6 3.6-7.2 8.2-7.2s8.2 2.6 8.2 7.2z" />
    </svg>
  )
}

// Admin dashboard: shield with a tick
function AdminIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2.8 19.4 5.6v6c0 4.6-3.1 8.3-7.4 9.8-4.3-1.5-7.4-5.2-7.4-9.8v-6z" />
      <path d="m8.6 12.2 2.4 2.4 4.4-4.6" />
    </svg>
  )
}

/* ─── NAV ──────────────────────────────────────────────────────────────────── */
function Nav({ onAdd, onAddCollection, onProfile, onMyPage, username = null, isAdmin = false, adminNewCount = 0, onAdmin, signedIn = true, onSignIn }) {
  const { t } = useI18n()
  const isPhone = useIsPhone()   // phones: account menu is a bottom sheet, Add is the floating button
  const [addOpen,  setAddOpen]  = useState(false)
  const addRef  = useRef(null)
  // Account menu (profile icon): "My page" + "Profile & settings". Without a username yet it is just the profile button.
  const [acctOpen, setAcctOpen] = useState(false)
  const acctRef = useRef(null)
  const hasAcctMenu = !!(username && onMyPage)

  useEffect(() => {
    function handleClick(e) {
      if (e.target.closest?.('[role="dialog"]')) return   // taps inside a bottom sheet
      if (addRef.current  && !addRef.current.contains(e.target))  setAddOpen(false)
      if (acctRef.current && !acctRef.current.contains(e.target)) setAcctOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const navIconBtn = {
    // Same round button as search filter / sort
    width: 42, height: 42, padding: 0, flexShrink: 0,
    ...GLASS,
    borderRadius: 'var(--r-full)', color: 'var(--text-primary)', cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  }

  const addItemStyle = {
    display: 'block', width: '100%', padding: '12px 16px', textAlign: 'left',
    fontSize: '0.9rem', color: 'var(--text-primary)', background: 'none',
    border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)',
    transition: 'background 150ms', whiteSpace: 'nowrap',
  }

  return (
    <div
      style={{ background: 'var(--cream)' /* opaque: search/filter rows scroll underneath and must not show through */, position: 'sticky', top: 0, zIndex: 10, paddingBottom: isPhone ? 7 : undefined }}
      className="
        px-5 py-[14px] flex items-center justify-between
        lg:w-screen lg:-ml-[max(0px,calc((100vw-1400px)/2))]
        lg:pl-[max(40px,calc((100vw-1400px)/2+40px))]
        lg:pr-[max(40px,calc((100vw-1400px)/2+40px))]
      "
    >
      <span style={{
        fontFamily: 'var(--font-body)', fontSize: '1.45rem', fontWeight: 800,
        color: 'var(--text-primary)', letterSpacing: '0.06em', textTransform: 'uppercase', lineHeight: 1,
      }}>MI SAZÓN</span>

      {!signedIn ? (
        <button
          onClick={onSignIn}
          style={{
            ...GLASS, color: 'var(--text-primary)', borderRadius: 'var(--r-full)',
            fontFamily: 'var(--font-body)', fontSize: '0.82rem',
            fontWeight: 600, letterSpacing: '0.03em',
            padding: '9px 20px', cursor: 'pointer',
            display: 'inline-flex', alignItems: 'center',
          }}
        >{t('nav.signIn')}</button>
      ) : (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div ref={addRef} style={{ position: 'relative', display: isPhone ? 'none' : undefined }}>
          <button
            onClick={() => setAddOpen(o => !o)}
            aria-haspopup="menu"
            aria-expanded={addOpen}
            style={{
              ...GLASS, color: 'var(--text-primary)', borderRadius: 'var(--r-full)',
              fontFamily: 'var(--font-body)', fontSize: '0.82rem',
              fontWeight: 500, letterSpacing: '0.05em',
              padding: '9px 22px', cursor: 'pointer',
              display: 'inline-flex', alignItems: 'center',
            }}
          >{t('nav.add')}</button>

          {addOpen && (
            <div role="menu" style={{
              position: 'absolute', right: 0, top: 'calc(100% + 8px)',
              background: 'var(--surface)', border: '1px solid var(--border-soft)',
              borderRadius: 8, boxShadow: '0 4px 20px rgba(0,0,0,0.10)',
              minWidth: 170, zIndex: 100, overflow: 'hidden',
            }}>
              <button
                role="menuitem"
                onClick={() => { setAddOpen(false); onAdd() }}
                style={{ ...addItemStyle, borderBottom: '1px solid var(--border-soft)' }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--green-primary)'; e.currentTarget.style.color = 'var(--on-primary)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-primary)' }}
              >{t('nav.addRecipe')}</button>
              <button
                role="menuitem"
                onClick={() => { setAddOpen(false); onAddCollection() }}
                style={addItemStyle}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--green-primary)'; e.currentTarget.style.color = 'var(--on-primary)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-primary)' }}
              >{t('nav.addCollection')}</button>
            </div>
          )}
        </div>

        {/* Admin only: shortcut to the admin dashboard, beside the profile icon */}
        {isAdmin && onAdmin && (
          <button
            onClick={onAdmin}
            aria-label={t('nav.admin')}
            title={t('nav.admin')}
            style={{ ...navIconBtn, position: 'relative' }}
          >
            <AdminIcon />
            {adminNewCount > 0 && (
              <span aria-hidden="true" style={{
                position: 'absolute', top: -4, right: -4,
                minWidth: 16, height: 16, padding: '0 4px', borderRadius: 999,
                background: 'var(--green-primary)', color: 'var(--on-primary)', border: '1.5px solid var(--cream)',
                fontSize: '0.62rem', fontWeight: 700, lineHeight: '13px', textAlign: 'center',
                boxSizing: 'border-box',
              }}>{adminNewCount > 9 ? '9+' : adminNewCount}</span>
            )}
          </button>
        )}

        {/* Account: "My page" + "Profile & settings" (sign out lives in there) */}
        <div ref={acctRef} style={{ position: 'relative' }}>
          <button
            onClick={hasAcctMenu ? () => setAcctOpen(o => !o) : onProfile}
            aria-label={hasAcctMenu ? t('nav.accountMenu') : t('nav.profile')}
            title={hasAcctMenu ? t('nav.accountMenu') : t('nav.profile')}
            {...(hasAcctMenu ? { 'aria-haspopup': 'menu', 'aria-expanded': acctOpen } : {})}
            style={navIconBtn}
          ><ProfileIcon /></button>

          {hasAcctMenu && !isPhone && acctOpen && (
            <div role="menu" style={{
              position: 'absolute', right: 0, top: 'calc(100% + 8px)',
              background: 'var(--surface)', border: '1px solid var(--border-soft)',
              borderRadius: 8, boxShadow: '0 4px 20px rgba(0,0,0,0.10)',
              minWidth: 190, zIndex: 100, overflow: 'hidden',
            }}>
              <div style={{
                padding: '10px 16px 8px', fontSize: '0.78rem', color: 'var(--text-tertiary)',
                fontFamily: 'var(--font-body)', borderBottom: '1px solid var(--border-soft)', overflowWrap: 'anywhere',
              }}>@{username}</div>
              <button
                role="menuitem"
                onClick={() => { setAcctOpen(false); onMyPage() }}
                style={{ ...addItemStyle, borderBottom: '1px solid var(--border-soft)' }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--green-primary)'; e.currentTarget.style.color = 'var(--on-primary)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-primary)' }}
              >{t('nav.myPage')}</button>
              <button
                role="menuitem"
                onClick={() => { setAcctOpen(false); onProfile() }}
                style={addItemStyle}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--green-primary)'; e.currentTarget.style.color = 'var(--on-primary)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-primary)' }}
              >{t('nav.profile')}</button>
            </div>
          )}
        </div>
        {hasAcctMenu && isPhone && (
          <BottomSheet open={acctOpen} onClose={() => setAcctOpen(false)} label={t('nav.accountMenu')}>
            <div style={{ padding: '2px 8px 10px', fontSize: '0.85rem', color: 'var(--text-tertiary)', fontFamily: 'var(--font-body)', overflowWrap: 'anywhere' }}>@{username}</div>
            <SheetRow onClick={() => { setAcctOpen(false); onMyPage() }}>{t('nav.myPage')}</SheetRow>
            <SheetRow last onClick={() => { setAcctOpen(false); onProfile() }}>{t('nav.profile')}</SheetRow>
          </BottomSheet>
        )}
      </div>
      )}
    </div>
  )
}

/* ─── FILTER ICON ───────────────────────────────────────────────────────────── */
// Circled glyphs matching the iOS app's SF Symbols (line.3.horizontal.decrease.circle and
// arrow.up.arrow.down.circle): outline normally, solid circle with the glyph cut out when active.
function CircleGlyph({ id, filled, children }) {
  const props = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
  if (!filled) return <svg {...props}><circle cx="12" cy="12" r="9.2" />{children}</svg>
  return (
    <svg {...props}>
      <defs>
        <mask id={id}>
          <rect width="24" height="24" fill="#fff" />
          <g stroke="#000" strokeWidth="1.8">{children}</g>
        </mask>
      </defs>
      <circle cx="12" cy="12" r="9.2" fill="currentColor" stroke="none" mask={`url(#${id})`} />
    </svg>
  )
}

function FilterIcon({ active = false }) {
  return (
    <CircleGlyph id="filter-cut" filled={active}>
      <line x1="7.2" y1="9.1" x2="16.8" y2="9.1" />
      <line x1="9" y1="12.1" x2="15" y2="12.1" />
      <line x1="10.8" y1="15.1" x2="13.2" y2="15.1" />
    </CircleGlyph>
  )
}

/* ─── SEARCH BAR ───────────────────────────────────────────────────────────── */
function SortIcon({ active = false }) {
  return (
    <CircleGlyph id="sort-cut" filled={active}>
      <path d="M9.3 16V8.3M6.8 10.7L9.3 8.2l2.5 2.5" />
      <path d="M14.7 8v7.7M12.2 13.3l2.5 2.5 2.5-2.5" />
    </CircleGlyph>
  )
}

// Sort button + small menu. `sort` = { options: ['newest', …], value, onChange }
function SortButton({ sort }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])
  const active = open || sort.value !== 'newest'
  return (
    <div ref={ref} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        onClick={() => setOpen(o => !o)}
        aria-label={t('sort.label')} aria-haspopup="menu" aria-expanded={open}
        style={{
          width: 42, height: 42, display: 'flex', alignItems: 'center', justifyContent: 'center',
          ...(active ? { background: 'var(--green-primary)', border: '1px solid var(--green-primary)' } : GLASS),
          borderRadius: 'var(--r-full)', color: active ? 'var(--on-primary)' : 'var(--text-secondary)',
          cursor: 'pointer', transition: 'background 150ms, border-color 150ms, color 150ms',
        }}
      ><SortIcon active={active} /></button>
      {open && (
        <div role="menu" style={{
          position: 'absolute', right: 0, top: 48, zIndex: 20, minWidth: 210,
          background: 'var(--surface)', border: '1px solid var(--border-soft)', borderRadius: 14,
          boxShadow: '0 8px 24px rgba(12,61,78,0.14)', padding: 6,
        }}>
          {sort.options.map(opt => {
            const selected = sort.value === opt
            return (
              <button
                key={opt} role="menuitemradio" aria-checked={selected}
                onClick={() => { sort.onChange(opt); setOpen(false) }}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                  width: '100%', textAlign: 'left', padding: '10px 12px', border: 'none',
                  borderRadius: 10, cursor: 'pointer', fontFamily: 'var(--font-body)', fontSize: '0.9rem',
                  background: selected ? 'var(--green-tint)' : 'transparent',
                  color: 'var(--text-primary)', fontWeight: selected ? 600 : 400,
                }}
              ><span>{t(`sort.${opt}`)}</span>
                {/* Random can be picked again to reshuffle, so it shows a re-sync icon instead of the tick */}
                {selected && (opt === 'random'
                  ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M21 12a9 9 0 0 0-15.5-6.2L3 8" /><path d="M3 3v5h5" />
                      <path d="M3 12a9 9 0 0 0 15.5 6.2L21 16" /><path d="M21 21v-5h-5" />
                    </svg>
                  : <span aria-hidden="true">✓</span>)}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function SearchBar({ search, onSearch, filtersOpen, onToggleFilters, hasActiveFilters, sort = null }) {
  const { t } = useI18n()
  const isPhone = useIsPhone()
  const filterActive = filtersOpen || hasActiveFilters
  return (
    <div
      style={{ background: 'var(--cream)', ...(isPhone ? { paddingTop: 2, paddingBottom: 3 } : {}) }}
      className="
        lg:w-screen lg:-ml-[max(0px,calc((100vw-1400px)/2))]
        lg:pl-[max(40px,calc((100vw-1400px)/2+40px))]
        lg:pr-[max(40px,calc((100vw-1400px)/2+40px))]
        px-5 py-3
      "
    >
      <div className="w-full lg:max-w-2xl" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input
          type="text" placeholder={t('browse.searchPlaceholder')}
          value={search} onChange={e => onSearch(e.target.value)}
          className="search-input"
          style={{
            flex: 1, minWidth: 0,
            ...GLASS,
            borderRadius: 'var(--r-full)', fontFamily: 'var(--font-body)',
            fontSize: '0.95rem', color: 'var(--placeholder)',
            padding: '10px 18px', outline: 'none',
          }}
        />
        <button
          onClick={onToggleFilters}
          aria-label={filtersOpen ? t('browse.closeFilters') : t('browse.openFilters')}
          style={{
            flexShrink: 0,
            width: 42, height: 42,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            ...(filterActive ? { background: 'var(--green-primary)', border: '1px solid var(--green-primary)' } : GLASS),
            borderRadius: 'var(--r-full)',
            color: filterActive ? 'var(--on-primary)' : 'var(--text-secondary)',
            cursor: 'pointer',
            transition: 'background 150ms, border-color 150ms, color 150ms',
          }}
        >
          <FilterIcon active={filterActive} />
        </button>
        {sort && <SortButton sort={sort} />}
      </div>
    </div>
  )
}

/* ─── FILTER CONSTANTS ──────────────────────────────────────────────────────── */
const DIETARY_FILTERS   = ['Vegetarian', 'Vegan', 'Pescatarian', 'Gluten free', 'Keto']
const MEAL_TYPE_FILTERS = ['Breakfast', 'Lunch', 'Dinner', 'Appetizer', 'Dessert', 'Snack', 'Side', 'Sauce']
const VISIBILITY_FILTERS = ['Public', 'Private']

/* ─── FILTER BAR ───────────────────────────────────────────────────────────── */
function PillGroup({ label, options, active, onToggle, renderLabel = o => o }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{
        fontSize: '0.65rem', fontWeight: 600, letterSpacing: '0.1em',
        textTransform: 'uppercase', color: 'var(--text-tertiary)',
        fontFamily: 'var(--font-body)', marginBottom: 8,
      }}>{label}</div>
      <div className="pill-row -mr-5 lg:mr-0" style={{
        display: 'flex', gap: 8, flexWrap: 'nowrap',
        overflowX: 'auto', WebkitOverflowScrolling: 'touch',
        msOverflowStyle: 'none', scrollbarWidth: 'none',
      }}>
        {options.map(opt => {
          const isActive = active.includes(opt)
          return (
            <button
              key={opt}
              onClick={() => onToggle(opt)}
              style={{
                flexShrink: 0,
                whiteSpace: 'nowrap',
                padding: '8px 14px',
                borderRadius: 'var(--r-full)',
                border: isActive ? '1.5px solid var(--green-primary)' : '1.5px solid var(--border-soft)',
                background: isActive ? 'var(--green-primary)' : 'var(--surface)',
                color: isActive ? 'var(--on-primary)' : 'var(--text-secondary)',
                fontSize: '0.78rem', fontWeight: isActive ? 600 : 400,
                fontFamily: 'var(--font-body)', cursor: 'pointer',
                transition: 'background 150ms, color 150ms, border-color 150ms',
              }}
            >{renderLabel(opt)}</button>
          )
        })}
      </div>
    </div>
  )
}

export function FilterBar({ activeDietary, activeMealTypes, activeTime, onToggleDietary, onToggleMealType, onToggleTime, visibility }) {
  const { t } = useI18n()
  return (
    <div
      style={{ background: 'var(--cream)' }}
      className="
        lg:w-screen lg:-ml-[max(0px,calc((100vw-1400px)/2))]
        lg:pl-[max(40px,calc((100vw-1400px)/2+40px))]
        lg:pr-[max(40px,calc((100vw-1400px)/2+40px))]
        px-5 pt-1 pb-2
      "
    >
      {visibility && (
        <PillGroup
          label={t('filter.visibility')}
          options={VISIBILITY_FILTERS}
          renderLabel={o => `${t(o === 'Public' ? 'filter.public' : 'filter.private')} (${o === 'Public' ? visibility.publicCount : visibility.privateCount})`}
          active={visibility.active}
          onToggle={visibility.onToggle}
        />
      )}
      <PillGroup
        label={t('filter.dietary')}
        options={DIETARY_FILTERS}
        renderLabel={o => tagLabel(t, 'dietary', o)}
        active={activeDietary}
        onToggle={onToggleDietary}
      />
      <PillGroup
        label={t('filter.mealType')}
        options={MEAL_TYPE_FILTERS}
        renderLabel={o => tagLabel(t, 'meal', o)}
        active={activeMealTypes}
        onToggle={onToggleMealType}
      />
      <PillGroup
        label={t('filter.time')}
        options={TIME_FILTERS.map(f => f.label)}
        renderLabel={o => t(TIME_FILTERS.find(f => f.label === o)?.tkey || '')}
        active={activeTime}
        onToggle={onToggleTime}
      />
    </div>
  )
}

/* ─── TAB BAR ──────────────────────────────────────────────────────────────── */
const TABS = [
  { key: 'mine',        tkey: 'tab.mine' },
  { key: 'favourites',  tkey: 'tab.favourites' },
  { key: 'collections', tkey: 'tab.collections' },
  { key: 'public',      tkey: 'tab.public' },
]

function TabBar({ active, onChange, dots = {} }) {
  const { t } = useI18n()
  const isPhone = useIsPhone()
  return (
    <div
      style={{
        background: 'var(--cream)',
        position: 'sticky',
        top: isPhone ? 65 : 62,
        zIndex: 9,
        borderBottom: '5px solid var(--cream)',
      }}
      className="
        lg:w-screen lg:-ml-[max(0px,calc((100vw-1400px)/2))]
        lg:pl-[max(40px,calc((100vw-1400px)/2+40px))]
        lg:pr-[max(40px,calc((100vw-1400px)/2+40px))]
        px-5
      "
    >
      <div style={{ display: 'flex', gap: 0, alignItems: 'flex-start' }}>
        {TABS.map((tab, i) => (
          <button
            key={tab.key}
            onClick={() => onChange(tab.key)}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              fontFamily: 'var(--font-body)', fontSize: '0.875rem',
              fontWeight: active === tab.key ? 600 : 400,
              color: active === tab.key ? 'var(--green-primary)' : 'var(--text-secondary)',
              paddingTop: 12, paddingBottom: 0,
              paddingLeft: i === 0 ? 0 : 16, paddingRight: 16,
              transition: 'color 150ms',
              display: 'flex', flexDirection: 'column', alignItems: 'center',
            }}
            onMouseEnter={e => { if (active !== tab.key) e.currentTarget.style.color = 'var(--text-primary)' }}
            onMouseLeave={e => { if (active !== tab.key) e.currentTarget.style.color = 'var(--text-secondary)' }}
          >
            <span style={{ paddingBottom: 5, position: 'relative' }}>
              {t(tab.tkey)}
              {dots[tab.key] && (
                <span
                  role="img" aria-label={t('explore.newDot')}
                  style={{
                    position: 'absolute', top: -3, right: -10,
                    width: 7, height: 7, borderRadius: '50%',
                    background: 'var(--green-primary)',
                  }}
                />
              )}
            </span>
            <span style={{
              display: 'block', width: '100%', height: 3,
              background: active === tab.key ? 'var(--green-primary)' : 'transparent',
              borderRadius: '2px 2px 0 0',
            }} />
          </button>
        ))}
      </div>
    </div>
  )
}

/* ─── HEART ICON ───────────────────────────────────────────────────────────── */
function HeartIcon({ filled }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round"
    >
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  )
}

/* ─── CLOCK ICON ────────────────────────────────────────────────────────────── */
function ClockIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2.5"
      strokeLinecap="round" strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  )
}

/* ─── BOOKMARK ICON ────────────────────────────────────────────────────────── */
function BookmarkIcon({ filled }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round"
    >
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
    </svg>
  )
}

/* ─── KEBAB ICON ────────────────────────────────────────────────────────────── */
function KebabIcon() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="5"  r="1.75" />
      <circle cx="12" cy="12" r="1.75" />
      <circle cx="12" cy="19" r="1.75" />
    </svg>
  )
}

/* ─── SECTION LABEL ────────────────────────────────────────────────────────── */
function SectionLabel({ children }) {
  return (
    <div style={{
      fontSize: '0.68rem', fontWeight: 500, letterSpacing: '0.12em',
      textTransform: 'uppercase', color: 'var(--text-tertiary)',
      fontFamily: 'var(--font-body)', marginBottom: 14,
    }}>{children}</div>
  )
}

/* ─── SHARED TIME FORMATTER ────────────────────────────────────────────────── */
function fmtTime(mins) {
  if (!mins) return null
  const h = Math.floor(mins / 60), m = mins % 60
  if (h > 0 && m > 0) return `${h}h ${m}${translate('time.min')}`
  return h > 0 ? `${h}h` : `${m}${translate('time.min')}`
}

/* ─── PORTRAIT CARD CONSTANTS ──────────────────────────────────────────────── */
/*
  Image cards:   2:3 aspect ratio, dark overlay, all-white text.
  No-image cards: no aspect ratio (height = content), Ivory bg, Dark Teal text.
*/

/* Overlay for image cards only: concentrated in the bottom quarter.
   The top ~55 % of the photo is completely clear; the scrim fades in
   steeply over the lower ~40 % so text at the bottom stays readable. */
const OVERLAY_IMAGE =
  'linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.80) 12%, rgba(0,0,0,0.28) 30%, rgba(0,0,0,0) 44%)'

/*
  Prep-time pill — shown on all recipe cards instead of the dietary tag.
  onPhoto=true  → white border + white text (over photo overlay)
  onPhoto=false → Bell Blue border + Bell Blue text (on white card bg)
  Background is always slightly transparent white.
  Returns null when no time data is available.
*/
function PrepTimePill({ mins, onPhoto = false }) {
  if (!mins) return null
  const accent = onPhoto ? '#FFFFFF' : '#3E92BF'
  const bgStyle = onPhoto
    ? { background: 'rgba(0,0,0,0.24)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }
    : { background: 'rgba(255,255,255,0.22)' }
  return (
    <span style={{
      ...bgStyle, color: accent,
      border: `1.5px solid ${accent}`,
      borderRadius: 'var(--r-full)', padding: '8px 12px',
      fontSize: '0.72rem', fontWeight: 500,
      fontFamily: 'var(--font-body)', lineHeight: 1,
      whiteSpace: 'nowrap',
      display: 'inline-flex', alignItems: 'center', gap: 5,
    }}>
      <ClockIcon />
      {fmtTime(mins)}
    </span>
  )
}

/* Reusable backdrop-blur icon button (heart / actions) */
const blurBtn = {
  background: 'rgba(0,0,0,0.24)',
  backdropFilter: 'blur(12px)',
  WebkitBackdropFilter: 'blur(12px)',
  borderRadius: 8,
  border: 'none', cursor: 'pointer',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  transition: 'background 150ms, color 150ms',
}

/* ─── MY RECIPE CARD ───────────────────────────────────────────────────────── */
function MyRecipeCard({ recipe, onClick, onToggleFavourite }) {
  const { t } = useI18n()
  const isPrivate = recipe.is_public === false
  const { nameRef, blockRef, overlay } = useTitleOverlay(OVERLAY_IMAGE, recipe.photo_url)
  const hasPhoto = !!recipe.photo_url
  const mealTypeLabel = recipe.meal_type
    ? (Array.isArray(recipe.meal_type) ? recipe.meal_type : [recipe.meal_type]).map(v => tagLabel(t, 'meal', v)).join(' · ')
    : null
  const dietaryLabel = recipe.dietary && recipe.dietary.length > 0
    ? tagLabel(t, 'dietary', Array.isArray(recipe.dietary) ? recipe.dietary[0] : recipe.dietary)
    : null

  /* ── IMAGE CARD: 2:3 ratio, absolute layout, white text ── */
  if (hasPhoto) {
    return (
      <div onClick={onClick} style={{
        position: 'relative', aspectRatio: '2/3',
        borderRadius: 8, overflow: 'hidden', cursor: 'pointer', background: '#000',
      }}>
        <CardImg src={recipe.photo_url} alt={recipe.name} style={{
          position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
        }} />
        <div style={{ position: 'absolute', inset: 0, background: overlay }} />

        {/* Top row: pill (left) + heart (right) */}
        <div style={{
          position: 'absolute', top: 12, left: 12, right: 12, zIndex: 2,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
        }}>
          <div><PrepTimePill mins={recipe.total_time_min} onPhoto /></div>
          <button
            onClick={onToggleFavourite}
            aria-label={recipe.is_favourite ? t('card.removeFav') : t('card.addFav')}
            style={{ ...blurBtn, padding: 10, color: recipe.is_favourite ? 'var(--heart)' : '#fff', flexShrink: 0 }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,0,0,0.42)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(0,0,0,0.24)'}
          ><HeartIcon filled={recipe.is_favourite} /></button>
        </div>

        {/* Bottom: eyebrow → title → dietary */}
        <div ref={blockRef} style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '0 14px 16px', zIndex: 2 }}>
          {mealTypeLabel && (
            <div style={{
              fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.1em',
              textTransform: 'uppercase', color: 'rgba(255,255,255,0.8)',
              fontFamily: 'var(--font-body)', marginBottom: 5,
            }}>{mealTypeLabel}</div>
          )}
          <div ref={nameRef} style={{
            fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 400,
            color: '#fff', lineHeight: 1.25, marginBottom: (dietaryLabel || recipe.is_public || isPrivate) ? 5 : 0,
            display: '-webkit-box', WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>{recipe.name}</div>
          {(dietaryLabel || recipe.is_public || isPrivate) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {isPrivate && (
                <span style={{
                  fontSize: '0.72rem', fontWeight: 600, fontFamily: 'var(--font-body)',
                  background: 'rgba(255,255,255,0.18)', color: 'rgba(255,255,255,0.9)',
                  borderRadius: 999, padding: '2px 8px', backdropFilter: 'blur(4px)',
                }}>{t('card.private')}</span>
              )}
              {recipe.is_public && (
                <span style={{
                  fontSize: '0.72rem', fontWeight: 600, fontFamily: 'var(--font-body)',
                  background: 'rgba(255,255,255,0.18)', color: 'rgba(255,255,255,0.9)',
                  borderRadius: 999, padding: '2px 8px',
                  backdropFilter: 'blur(4px)',
                }}>{t('card.public')}</span>
              )}
              {dietaryLabel && (
                <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'rgba(255,255,255,0.8)', fontFamily: 'var(--font-body)' }}>
                  {dietaryLabel}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    )
  }

  /* ── NO-IMAGE CARD: content-height, white bg, Dark Teal text ── */
  return (
    <div onClick={onClick} style={{
      position: 'relative', borderRadius: 8, overflow: 'hidden', cursor: 'pointer',
      background: 'var(--surface)', border: '1px solid var(--border-card)',
      display: 'flex', flexDirection: 'column',
    }}>
      {/* Top row: pill + heart */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: 8, padding: '12px 12px 0',
      }}>
        <div><PrepTimePill mins={recipe.total_time_min} /></div>
        <button
          onClick={onToggleFavourite}
          aria-label={recipe.is_favourite ? t('card.removeFav') : t('card.addFav')}
          style={{
            background: 'none', border: 'none', cursor: 'pointer', padding: 6,
            color: recipe.is_favourite ? 'var(--heart)' : 'var(--text-primary)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0, borderRadius: 6, transition: 'background 150ms',
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'var(--ink-08)'}
          onMouseLeave={e => e.currentTarget.style.background = 'none'}
        ><HeartIcon filled={recipe.is_favourite} /></button>
      </div>

      {/* Spacer */}
      <div style={{ flex: 1, minHeight: 28 }} />

      {/* Bottom: eyebrow → title → dietary */}
      <div style={{ padding: '0 14px 16px' }}>
        {mealTypeLabel && (
          <div style={{
            fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.1em',
            textTransform: 'uppercase', color: 'var(--ink-50)',
            fontFamily: 'var(--font-body)', marginBottom: 5,
          }}>{mealTypeLabel}</div>
        )}
        <div style={{
          fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 400,
          color: 'var(--text-primary)', lineHeight: 1.25, marginBottom: (dietaryLabel || recipe.is_public || isPrivate) ? 5 : 0,
          display: '-webkit-box', WebkitLineClamp: 3,
          WebkitBoxOrient: 'vertical', overflow: 'hidden',
        }}>{recipe.name}</div>
        {(dietaryLabel || recipe.is_public || isPrivate) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {isPrivate && (
              <span style={{
                fontSize: '0.72rem', fontWeight: 600, fontFamily: 'var(--font-body)',
                background: 'var(--ink-08)', color: 'var(--text-secondary)',
                borderRadius: 999, padding: '2px 8px',
              }}>{t('card.private')}</span>
            )}
            {recipe.is_public && (
              <span style={{
                fontSize: '0.72rem', fontWeight: 600, fontFamily: 'var(--font-body)',
                background: 'var(--green-light)', color: 'var(--green-primary)',
                borderRadius: 999, padding: '2px 8px',
              }}>{t('card.public')}</span>
            )}
            {dietaryLabel && (
              <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--ink-55)', fontFamily: 'var(--font-body)' }}>
                {dietaryLabel}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/* ─── PUBLIC RECIPE CARD ───────────────────────────────────────────────────── */
/*
  Mirrors MyRecipeCard. Top-right shows a like heart (same pattern as My recipes).
  Liking adds the recipe to the user's Liked tab without copying it to My recipes.
*/
function NewBadge({ onPhoto = false }) {
  const { t } = useI18n()
  return (
    <span style={{
      display: 'inline-block', marginBottom: 8,
      background: onPhoto ? 'var(--surface)' : 'var(--green-primary)', color: onPhoto ? 'var(--text-primary)' : 'var(--on-primary)',
      fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase',
      padding: '3px 8px', borderRadius: 999, fontFamily: 'var(--font-body)',
    }}>{t('explore.new')}</span>
  )
}

function PublicRecipeCard({ recipe, onClick, onToggleLike, isNew = false, onOpenUser = null }) {
  const { t } = useI18n()
  const { nameRef, blockRef, overlay } = useTitleOverlay(OVERLAY_IMAGE, recipe.photo_url)
  const hasPhoto = !!recipe.photo_url
  const mealTypeLabel = recipe.meal_type
    ? (Array.isArray(recipe.meal_type) ? recipe.meal_type : [recipe.meal_type]).map(v => tagLabel(t, 'meal', v)).join(' · ')
    : null
  const dietaryLabel = recipe.dietary && recipe.dietary.length > 0
    ? tagLabel(t, 'dietary', Array.isArray(recipe.dietary) ? recipe.dietary[0] : recipe.dietary)
    : null

  /* ── IMAGE CARD ── */
  if (hasPhoto) {
    return (
      <div onClick={onClick} style={{
        position: 'relative', aspectRatio: '2/3',
        borderRadius: 8, overflow: 'hidden', cursor: 'pointer', background: '#000',
      }}>
        <CardImg src={recipe.photo_url} alt={recipe.name} style={{
          position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
        }} />
        <div style={{ position: 'absolute', inset: 0, background: overlay }} />

        {/* Top row: pill (left) + heart (right) */}
        <div style={{
          position: 'absolute', top: 12, left: 12, right: 12, zIndex: 2,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
        }}>
          <div><PrepTimePill mins={recipe.total_time_min} onPhoto /></div>
          <button
            onClick={onToggleLike}
            aria-label={recipe.is_liked ? t('card.unlike') : t('card.like')}
            style={{ ...blurBtn, padding: 10, color: recipe.is_liked ? 'var(--heart)' : '#fff', flexShrink: 0 }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,0,0,0.42)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(0,0,0,0.24)'}
          ><HeartIcon filled={recipe.is_liked} /></button>
        </div>

        {/* Bottom: eyebrow → title → dietary → attribution */}
        <div ref={blockRef} style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '0 14px 16px', zIndex: 2 }}>
          {isNew && <NewBadge onPhoto />}
          {mealTypeLabel && (
            <div style={{
              fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.1em',
              textTransform: 'uppercase', color: 'rgba(255,255,255,0.8)',
              fontFamily: 'var(--font-body)', marginBottom: 5,
            }}>{mealTypeLabel}</div>
          )}
          <div ref={nameRef} style={{
            fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 400,
            color: '#fff', lineHeight: 1.25, marginBottom: dietaryLabel ? 5 : 0,
            display: '-webkit-box', WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>{recipe.name}</div>
          {dietaryLabel && (
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'rgba(255,255,255,0.8)', fontFamily: 'var(--font-body)' }}>
              {dietaryLabel}
            </div>
          )}
          {recipe.author_username && (
            <div style={{
              fontSize: '0.68rem', fontFamily: 'var(--font-body)',
              color: 'rgba(255,255,255,0.55)',
              marginTop: 6, letterSpacing: '0.01em',
            }}>
              <AuthorText tkey="card.by" author={recipe.author_username} onOpen={onOpenUser} stopPropagation linkStyle={{ padding: '6px 4px', margin: '-6px -4px' }} />
            </div>
          )}
        </div>
      </div>
    )
  }

  /* ── NO-IMAGE CARD ── */
  return (
    <div onClick={onClick} style={{
      position: 'relative', borderRadius: 8, overflow: 'hidden', cursor: 'pointer',
      background: 'var(--surface)', border: '1px solid var(--border-card)',
      display: 'flex', flexDirection: 'column',
    }}>
      {/* Top row: pill + heart */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: 8, padding: '12px 12px 0',
      }}>
        <div><PrepTimePill mins={recipe.total_time_min} /></div>
        <button
          onClick={onToggleLike}
          aria-label={recipe.is_liked ? t('card.unlike') : t('card.like')}
          style={{
            background: 'none', border: 'none', cursor: 'pointer', padding: 6,
            color: recipe.is_liked ? 'var(--heart)' : 'var(--text-primary)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0, borderRadius: 6, transition: 'background 150ms',
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'var(--ink-08)'}
          onMouseLeave={e => e.currentTarget.style.background = 'none'}
        ><HeartIcon filled={recipe.is_liked} /></button>
      </div>

      {/* Spacer */}
      <div style={{ flex: 1, minHeight: 28 }} />

      {/* Bottom: eyebrow → title → dietary → attribution */}
      <div style={{ padding: '0 14px 16px' }}>
        {isNew && <NewBadge />}
        {mealTypeLabel && (
          <div style={{
            fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.1em',
            textTransform: 'uppercase', color: 'var(--ink-50)',
            fontFamily: 'var(--font-body)', marginBottom: 5,
          }}>{mealTypeLabel}</div>
        )}
        <div style={{
          fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 400,
          color: 'var(--text-primary)', lineHeight: 1.25, marginBottom: dietaryLabel ? 5 : 0,
          display: '-webkit-box', WebkitLineClamp: 3,
          WebkitBoxOrient: 'vertical', overflow: 'hidden',
        }}>{recipe.name}</div>
        {dietaryLabel && (
          <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--ink-55)', fontFamily: 'var(--font-body)' }}>
            {dietaryLabel}
          </div>
        )}
        {recipe.author_username && (
          <div style={{
            fontSize: '0.68rem', fontFamily: 'var(--font-body)',
            color: 'var(--text-tertiary)',
            marginTop: 6, letterSpacing: '0.01em',
          }}>
            <AuthorText tkey="card.by" author={recipe.author_username} onOpen={onOpenUser} stopPropagation linkStyle={{ padding: '6px 4px', margin: '-6px -4px' }} />
          </div>
        )}
      </div>
    </div>
  )
}

/* ─── EMPTY STATES ──────────────────────────────────────────────────────────── */

/* Generic — search returns no matches */
function EmptyState({ title, sub }) {
  return (
    <div style={{
      background: 'var(--surface)', borderRadius: 14,
      border: '1px solid var(--border-soft)',
      padding: '36px 20px', textAlign: 'center',
    }}>
      <div style={{ fontFamily: 'var(--font-body)', fontSize: '1rem', color: 'var(--text-primary)', marginBottom: 5 }}>{title}</div>
      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>{sub}</div>
    </div>
  )
}

/* My Recipes — first-time user, clickable */
function EmptyMyRecipes({ onAdd }) {
  const { t } = useI18n()
  return (
    <button
      type="button"
      onClick={onAdd}
      style={{
        width: '100%', background: 'var(--surface)', borderRadius: 14,
        border: '1.5px dashed var(--border)',
        padding: '48px 24px', textAlign: 'center', cursor: 'pointer',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0,
        transition: 'border-color 150ms, background 150ms',
      }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--green-primary)'; e.currentTarget.style.background = 'var(--cream)' }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--surface)' }}
    >
      <div style={{ color: 'var(--green-primary)', marginBottom: 16 }}>
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="16" />
          <line x1="8" y1="12" x2="16" y2="12" />
        </svg>
      </div>
      <div style={{
        fontFamily: 'var(--font-body)', fontSize: '1rem', fontWeight: 600,
        color: 'var(--text-primary)', marginBottom: 8,
      }}>{t('empty.mine.title')}</div>
      <div style={{
        fontSize: '0.85rem', color: 'var(--text-secondary)',
        fontFamily: 'var(--font-body)', lineHeight: 1.5,
      }}>{t('empty.mine.body')}</div>
    </button>
  )
}

/* Signed-out visitor on a tab that needs an account */
function SignedOutPitch({ tab, onCreate, onSignIn, asCard = false }) {
  const { t } = useI18n()
  if (asCard) {
    // Same container as a no-photo recipe card, so it sits in the grid like another recipe
    return (
      <div style={{
        borderRadius: 8, background: 'var(--surface)', border: '1px solid var(--border-card)',
        padding: '28px 16px 22px', display: 'flex', flexDirection: 'column', alignItems: 'flex-start',
      }}>
        <div style={{
          fontFamily: 'var(--font-display)', fontSize: '1.1rem', fontWeight: 400,
          color: 'var(--text-primary)', marginBottom: 6, lineHeight: 1.2,
        }}>{t(`guest.${tab}.title`)}</div>
        <div style={{
          fontSize: '0.8rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-body)',
          lineHeight: 1.45, marginBottom: 16,
        }}>{t(`guest.${tab}.body`)}</div>
        <button onClick={onCreate} style={{
          background: 'var(--green-primary)', color: 'var(--on-primary)', border: 'none', borderRadius: 999,
          padding: '10px 18px', fontFamily: 'var(--font-body)', fontSize: '0.82rem', fontWeight: 600,
          cursor: 'pointer',
        }}>{t('guest.cta')}</button>
        <button onClick={onSignIn} style={{
          marginTop: 8, background: 'none', border: 'none', cursor: 'pointer', padding: '4px 0',
          color: 'var(--text-secondary)', fontFamily: 'var(--font-body)', fontSize: '0.78rem',
          textDecoration: 'underline', textUnderlineOffset: 3,
        }}>{t('guest.signIn')}</button>
      </div>
    )
  }
  return (
    <div style={{
      background: 'var(--surface)', borderRadius: 14, border: '1px solid var(--border-soft)',
      padding: '44px 24px', textAlign: 'center',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
    }}>
      <div style={{
        fontFamily: 'var(--font-display)', fontSize: '1.35rem', fontWeight: 400,
        color: 'var(--text-primary)', marginBottom: 8, lineHeight: 1.2,
      }}>{t(`guest.${tab}.title`)}</div>
      <div style={{
        fontSize: '0.88rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-body)',
        lineHeight: 1.5, maxWidth: 340, marginBottom: 22,
      }}>{t(`guest.${tab}.body`)}</div>
      <button onClick={onCreate} style={{
        background: 'var(--green-primary)', color: 'var(--on-primary)', border: 'none', borderRadius: 999,
        padding: '12px 26px', fontFamily: 'var(--font-body)', fontSize: '0.92rem', fontWeight: 600,
        cursor: 'pointer',
      }}>{t('guest.cta')}</button>
      <button onClick={onSignIn} style={{
        marginTop: 10, background: 'none', border: 'none', cursor: 'pointer', padding: '6px 8px',
        color: 'var(--text-secondary)', fontFamily: 'var(--font-body)', fontSize: '0.85rem',
        textDecoration: 'underline', textUnderlineOffset: 3,
      }}>{t('guest.signIn')}</button>
    </div>
  )
}

/* Liked — no liked recipes yet */
function EmptyLiked() {
  const { t } = useI18n()
  return (
    <div style={{
      background: 'var(--surface)', borderRadius: 14,
      border: '1px solid var(--border-soft)',
      padding: '48px 24px', textAlign: 'center',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
    }}>
      <div style={{ color: 'var(--heart)', marginBottom: 16, opacity: 0.8 }}>
        <svg width="30" height="30" viewBox="0 0 24 24"
          fill="none" stroke="currentColor" strokeWidth="1.75"
          strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
      </div>
      <div style={{
        fontFamily: 'var(--font-body)', fontSize: '1rem', fontWeight: 600,
        color: 'var(--text-primary)', marginBottom: 8,
      }}>{t('empty.liked.title')}</div>
      <div style={{
        fontSize: '0.85rem', color: 'var(--text-secondary)',
        fontFamily: 'var(--font-body)', lineHeight: 1.5, maxWidth: 260,
      }}>{t('empty.liked.body')}</div>
    </div>
  )
}

/* Explore — no public recipes yet */
function EmptyExplore() {
  const { t } = useI18n()
  return (
    <div style={{
      background: 'var(--surface)', borderRadius: 14,
      border: '1px solid var(--border-soft)',
      padding: '48px 24px', textAlign: 'center',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
    }}>
      <div style={{ color: 'var(--green-primary)', marginBottom: 16 }}>
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
        </svg>
      </div>
      <div style={{
        fontFamily: 'var(--font-body)', fontSize: '1rem', fontWeight: 600,
        color: 'var(--text-primary)', marginBottom: 8,
      }}>{t('empty.explore.title')}</div>
      <div style={{
        fontSize: '0.85rem', color: 'var(--text-secondary)',
        fontFamily: 'var(--font-body)', lineHeight: 1.5, maxWidth: 280,
      }}>{t('empty.explore.body')}</div>
    </div>
  )
}

/* ─── COLLECTION PHOTO GRID ─────────────────────────────────────────────────
   Renders up to 4 recipe photos in a 2×2 grid. Empty cells fall back to the
   app's teal primary colour so the card always has a consistent visual weight.  */
function CollectionPhotoGrid({ photos = [], cover = null }) {
  // A user-chosen cover replaces the collage with one full image
  if (cover) {
    return (
      <div style={{ height: '100%', background: 'var(--green-primary)',  overflow: 'hidden' }}>
        <CardImg src={cover} alt="" sizes="50vw" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </div>
    )
  }
  const slots = [photos[0] || null, photos[1] || null, photos[2] || null, photos[3] || null]
  const hasAnyPhoto = photos.length > 0

  if (!hasAnyPhoto) {
    return (
      <div style={{
        height: '100%',
        background: 'var(--green-primary)',
        
      }} />
    )
  }

  return (
    <div style={{
      height: '100%',
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gridTemplateRows: '1fr 1fr',
      gap: 2,
      background: 'var(--green-primary)', // shows through gaps + fills empty cells
      
      overflow: 'hidden',
    }}>
      {slots.map((url, i) => (
        url
          ? <CardImg key={i} src={url} alt="" sizes="25vw" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : <div key={i} style={{ background: 'var(--green-primary)' }} />
      ))}
    </div>
  )
}


/* ─── COLLECTION CARD ─────────────────────────────────────────────────────────
   Mirrors the recipe photo card: 2:3, photo/collage behind a dark gradient,
   white text on the image. Count pill top-left, kebab top-right, then
   title + description at the bottom.                                          */
function CollectionCard({ collection, onClick, onRename, onSelectCover, onDelete, readOnly = false }) {
  const { t } = useI18n()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const count = collection.recipe_count || 0
  const hasDescription = !!collection.description

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Only a user-chosen cover gives the photo card; "Default" is the plain teal card
  const hasImage = !!collection.cover_photo_url

  const kebab = readOnly ? null : (
        <div ref={menuRef} style={{ position: 'relative', flexShrink: 0, pointerEvents: 'auto' }}>
          <button
            onClick={e => { e.stopPropagation(); setMenuOpen(o => !o) }}
            aria-label={t('col.options')}
            style={{ ...blurBtn, padding: 8, color: '#fff' }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,0,0,0.42)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(0,0,0,0.24)'}
          >
            <KebabIcon />
          </button>

          {menuOpen && (
            <div style={{
              position: 'absolute', right: 0, top: 'calc(100% + 4px)',
              background: 'var(--surface)', border: '1px solid var(--border-soft)',
              borderRadius: 8, boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
              minWidth: 140, zIndex: 200, overflow: 'hidden',
            }}>
              <button
                onClick={e => { e.stopPropagation(); setMenuOpen(false); onRename() }}
                style={{
                  display: 'block', width: '100%', padding: '12px 16px', textAlign: 'left',
                  fontSize: '0.88rem', color: 'var(--text-primary)', background: 'none',
                  border: 'none', borderBottom: '1px solid var(--border-soft)',
                  cursor: 'pointer', fontFamily: 'var(--font-body)', transition: 'background 150ms',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--green-primary)'; e.currentTarget.style.color = 'var(--on-primary)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-primary)' }}
              >{t('col.edit')}</button>
              {/* Only when a recipe in the collection has a photo to choose from */}
              {collection.photos?.length > 0 && (
                <button
                  onClick={e => { e.stopPropagation(); setMenuOpen(false); onSelectCover() }}
                  style={{
                    display: 'block', width: '100%', padding: '12px 16px', textAlign: 'left', whiteSpace: 'nowrap',
                    fontSize: '0.88rem', color: 'var(--text-primary)', background: 'none',
                    border: 'none', borderBottom: '1px solid var(--border-soft)',
                    cursor: 'pointer', fontFamily: 'var(--font-body)', transition: 'background 150ms',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'var(--green-primary)'; e.currentTarget.style.color = 'var(--on-primary)' }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-primary)' }}
                >{t('col.selectCover')}</button>
              )}
              <button
                onClick={e => { e.stopPropagation(); setMenuOpen(false); onDelete() }}
                style={{
                  display: 'block', width: '100%', padding: '12px 16px', textAlign: 'left',
                  fontSize: '0.88rem', color: 'var(--danger-menu)', background: 'none',
                  border: 'none', cursor: 'pointer',
                  fontFamily: 'var(--font-body)', transition: 'background 150ms, color 150ms',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--danger-hover)'; e.currentTarget.style.color = 'var(--on-primary)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--danger-menu)' }}
              >{t('col.delete')}</button>
            </div>
          )}
        </div>
  )

  const textBlock = (
    <>
        <div style={{
          fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.1em',
          textTransform: 'uppercase', color: 'rgba(255,255,255,0.8)',
          fontFamily: 'var(--font-body)', marginBottom: 5,
        }}>{t('col.eyebrow')}</div>
        <div style={{
          fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 400,
          color: '#fff', lineHeight: 1.25, marginBottom: hasDescription ? 6 : 0,
          display: '-webkit-box', WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical', overflow: 'hidden',
        }}>{collection.name}</div>
        {hasDescription && (
          <div style={{
            fontSize: '0.78rem', lineHeight: 1.4, color: 'rgba(255,255,255,0.92)',
            fontFamily: 'var(--font-body)',
            display: '-webkit-box', WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>{collection.description}</div>
        )}
        {/* Recipe count — same treatment as the dietary label on recipe cards */}
        <div style={{
          fontSize: '0.72rem', fontWeight: 600, color: 'rgba(255,255,255,0.8)',
          fontFamily: 'var(--font-body)', marginTop: hasDescription ? 8 : 5,
        }}>{t('col.recipeCount', { count })}</div>
    </>
  )

  /* ── NO-IMAGE CARD: content-height like the no-photo recipe card, on Dark Teal ── */
  if (!hasImage) {
    return (
      <div onClick={onClick} style={{
        position: 'relative', borderRadius: 8, cursor: 'pointer',
        background: 'var(--fixed-teal)', display: 'flex', flexDirection: 'column',
      }}>
        <div style={{
          display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-end',
          gap: 8, padding: '12px 12px 0',
        }}>
          {kebab}
        </div>
        <div style={{ flex: 1, minHeight: 28 }} />
        <div style={{ padding: '0 14px 16px' }}>
          {textBlock}
        </div>
      </div>
    )
  }

  // Taller, darker gradient when a description needs to stay readable
  const overlay = hasDescription
    ? 'linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.86) 22%, rgba(0,0,0,0.5) 46%, rgba(0,0,0,0) 66%)'
    : OVERLAY_IMAGE

  return (
    // Outer wrapper is overflow:visible so the kebab dropdown isn't clipped;
    // the inner layer clips the image to the rounded card shape.
    <div
      onClick={onClick}
      style={{ position: 'relative', aspectRatio: '2/3', borderRadius: 8, cursor: 'pointer' }}
    >
      <div style={{ position: 'absolute', inset: 0, borderRadius: 8, overflow: 'hidden', background: 'var(--green-primary)' }}>
        <CollectionPhotoGrid cover={collection.cover_photo_url} />
        <div style={{ position: 'absolute', inset: 0, background: overlay }} />
      </div>

      {/* Top row: count pill (left) + kebab (right) */}
      <div style={{
        position: 'absolute', top: 12, left: 12, right: 12, zIndex: 2,
        display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-end', gap: 8,
        pointerEvents: 'none',
      }}>

        {kebab}
      </div>

      {/* Bottom: eyebrow → title → description */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0, padding: '0 14px 16px', zIndex: 2,
        pointerEvents: 'none',
      }}>
        {textBlock}
      </div>
    </div>
  )
}

/* ─── EMPTY COLLECTION CARD ─────────────────────────────────────────────────
   Card-shaped empty state — sits as the first item in the collections grid.
   Matches CollectionCard dimensions (2/3 photo area + bottom info section).  */
function EmptyCollectionCard({ onCreate }) {
  const { t } = useI18n()
  return (
    <div
      onClick={onCreate}
      style={{
        borderRadius: 10, overflow: 'hidden', cursor: 'pointer',
        background: 'var(--surface)', border: '1.5px dashed var(--border)',
      }}
    >
      {/* 1/3 the height of a real card (2/3 ratio ÷ 3 = 2/9) */}
      <div style={{
        aspectRatio: '2/1',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        gap: 8, padding: '14px 16px',
        background: 'var(--green-tint)',
      }}>
        <div style={{ color: 'var(--green-primary)', opacity: 0.7 }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <line x1="12" y1="10" x2="12" y2="16" />
            <line x1="9" y1="13" x2="15" y2="13" />
          </svg>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            fontFamily: 'var(--font-body)', fontSize: '0.82rem', fontWeight: 600,
            color: 'var(--text-primary)', marginBottom: 2, lineHeight: 1.3,
          }}>{t('col.newTitle')}</div>
          <div style={{
            fontSize: '0.72rem', color: 'var(--text-secondary)',
            fontFamily: 'var(--font-body)', lineHeight: 1.4,
          }}>{t('col.tapToCreate')}</div>
        </div>
      </div>
    </div>
  )
}

/* ─── BROWSE ───────────────────────────────────────────────────────────────── */
export default function Browse({ onSelect, onAdd, session, activeTab, onTabChange, onProfile, onMyPage, onOpenUser, username = null, onSelectCollection, isAdmin = false, adminNewCount = 0, onAdmin, mySort = 'newest', onMySortChange, refreshKey = 0, onRequireAccount, onSignIn }) {
  const { t, lang } = useI18n()
  // Signed-out visitors browse Explore; anything that needs an account calls onRequireAccount
  const uid = session?.user?.id || null
  // Explore's sort lives for the session only (resets to newest on reload); My Recipes' is saved on the profile.
  const [exploreSort, setExploreSortState] = useState(sortSession.explore)
  const [, setShuffleTick] = useState(0)   // bumped to re-render when Random is picked again
  const isPhone = useIsPhone()
  const [addSheetOpen, setAddSheetOpen] = useState(false)
  // Start from the cached lists when they're still fresh (coming back from a recipe), so the
  // database isn't hit again for nothing. Any write or two minutes makes the cache stale.
  const [cached] = useState(() => (uid ? getListCache(uid) : null))
  const [myRecipes, setMyRecipes]         = useState(cached ? cached.my : [])
  const [publicRecipes, setPublicRecipes] = useState(cached ? cached.pub : [])
  const [collections, setCollections]     = useState(cached ? cached.collections : [])
  const [loading, setLoading]             = useState(!cached)
  // Authors I have blocked: their recipes are left out of Explore and Liked (same as the iOS app).
  // A ref, not state, because it only filters what fetchAll stores and what the "new recipes" check asks for.
  const blockedRef = useRef(new Set(cached?.blocked || []))
  // Signed out: the two sample recipes (read-only) shown in My Recipes and the Sample collection
  const [samples, setSamples]             = useState([])
  const [sampleOpen, setSampleOpen]       = useState(false)
  const [search, setSearch]               = useState('')
  const [activeDietary,   setActiveDietary]   = useState([])
  const [activeMealTypes, setActiveMealTypes] = useState([])
  const [activeTime,      setActiveTime]      = useState([])
  const [activeVisibility, setActiveVisibility] = useState([])   // 'Public' | 'Private' — your own recipes only
  // When this user last opened Explore (profiles.explore_seen_at). undefined = not loaded /
  // column missing (feature stays off, never breaks the page); number = ms timestamp.
  const [exploreSeenAt, setExploreSeenAt] = useState(undefined)
  // When the newest recipe by someone else was made public (checked in the background — every 5 min while
  // the app is open and visible — so the Explore dot appears without reopening the app).
  const [newestPublicAt, setNewestPublicAt] = useState(0)
  const [filtersOpen, setFiltersOpen]         = useState(false)

  // ── Collection management modal ───────────────────────────────────────────
  // modalMode: null | 'create' | 'rename'
  const [modalMode,    setModalMode]    = useState(null)
  const [renameTarget, setRenameTarget] = useState(null)
  const [coverTarget,  setCoverTarget]  = useState(null)   // collection whose cover is being picked

  // Generic pill toggle — adds the tag if absent, removes it if present
  function makeToggle(setter) {
    return tag => setter(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag])
  }

  function matchesFilters(recipe) {
    // Visibility — applies to your own recipes only (other people's recipes are public by definition)
    if (activeVisibility.length > 0 && uid && recipe.user_id === uid) {
      const key = recipe.is_public ? 'Public' : 'Private'
      if (!activeVisibility.includes(key)) return false
    }
    // Dietary — AND: recipe must carry every selected dietary tag
    if (activeDietary.length > 0) {
      const tags = Array.isArray(recipe.dietary) ? recipe.dietary : []
      if (!activeDietary.every(f => tags.includes(f))) return false
    }
    // Meal type — OR: recipe must match at least one selected type
    if (activeMealTypes.length > 0) {
      const types = Array.isArray(recipe.meal_type)
        ? recipe.meal_type
        : recipe.meal_type ? [recipe.meal_type] : []
      if (!activeMealTypes.some(t => types.includes(t))) return false
    }
    // Time — OR: recipe's total time must be within the broadest selected range
    if (activeTime.length > 0) {
      const maxMins = Math.max(
        ...activeTime.map(lbl => TIME_FILTERS.find(t => t.label === lbl)?.maxMins ?? 0)
      )
      const recipeTime = recipe.total_time_min ?? recipe.total_time_max
      if (!recipeTime || recipeTime > maxMins) return false
    }
    return true
  }

  /* ── Search matching ────────────────────────────────────────────────────────
     Checks the recipe name first (fast path), then falls back to scanning
     ingredient names. Both are treated with equal weight — a recipe surfaces
     if either its title OR any ingredient contains the query string.
     No scoring: simple OR logic keeps the implementation readable and fast
     since all data is already in memory.                                      */
  function matchesSearch(recipe, q) {
    if (!q) return true
    if (recipe.name.toLowerCase().includes(q)) return true
    if (recipe.cuisine && recipe.cuisine.toLowerCase().includes(q)) return true
    if (Array.isArray(recipe.ingredients)) {
      return recipe.ingredients.some(
        ing => ing.name && ing.name.toLowerCase().includes(q)
      )
    }
    return false
  }

  useEffect(() => { if (!cached) fetchAll() }, [])

  // A brand-new account's starter recipes are added right after its profile is created, which can be
  // after the first load — reload the lists once when App says so.
  useEffect(() => { if (refreshKey > 0) fetchAll() }, [refreshKey])

  // Load the Explore "last seen" time (profiles.explore_seen_at, so it follows the user across
  // devices). First time ever → start counting from now. If the profile column can't be read or
  // written (migration not run, no profile row yet) fall back to this browser's copy so the dot
  // still works.
  useEffect(() => {
    if (!uid) return
    let cancelled = false
    const localKey = 'sazon_explore_seen_' + uid
    const readLocal = () => { try { return Number(localStorage.getItem(localKey)) || 0 } catch { return 0 } }
    supabase.from('profiles').select('explore_seen_at').eq('id', uid).maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        if (!error && data && data.explore_seen_at) {
          setExploreSeenAt(new Date(data.explore_seen_at).getTime())
          return
        }
        const start = readLocal() || Date.now()
        setExploreSeenAt(start)
        try { localStorage.setItem(localKey, String(start)) } catch { /* ignore */ }
        if (!error && data) {
          supabase.from('profiles').update({ explore_seen_at: new Date(start).toISOString() }).eq('id', uid)
        }
      })
    return () => { cancelled = true }
  }, [uid])

  // Background check for new public recipes: on open, every minute, and when the app comes back to
  // the foreground. A light one-row query, so the dot shows up even if the app stayed open all day.
  useEffect(() => {
    if (!uid || loading) return
    let cancelled = false
    let lastCheck = 0
    async function check() {
      if (document.visibilityState === 'hidden') return        // nobody is looking
      if (Date.now() - lastCheck < 60000) return              // at most once a minute
      lastCheck = Date.now()
      const base = () => {
        let q = supabase.from('recipes').select('made_public_at, created_at')
          .eq('is_public', true).neq('user_id', uid)
        // a blocked author's new recipe must not light the dot
        if (blockedRef.current.size) q = q.not('user_id', 'in', `(${[...blockedRef.current].join(',')})`)
        return q.limit(1)
      }
      let res = await base().order('made_public_at', { ascending: false, nullsFirst: false })
      if (res.error) res = await base().order('created_at', { ascending: false })   // migration not run yet
      const r = res.data && res.data[0]
      if (!cancelled && r) setNewestPublicAt(new Date(r.made_public_at || r.created_at).getTime())
    }
    check()
    const timer = setInterval(check, 5 * 60000)
    const onVisible = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', check)
    return () => {
      cancelled = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', check)
    }
  }, [uid, loading])

  // Opening Explore clears the dot (and remembers it on the profile, so it holds on every device).
  useEffect(() => {
    if (!uid || activeTab !== 'public' || loading || exploreSeenAt === undefined) return
    const now = Date.now()
    // The list may be older than the dot (it was found by the background check): reload it.
    if (newestPublicAt > exploreSeenAt && !publicRecipes.some(r => new Date(r.made_public_at || r.created_at).getTime() >= newestPublicAt)) fetchAll()
    setExploreSeenAt(now)
    try { localStorage.setItem('sazon_explore_seen_' + uid, String(now)) } catch { /* ignore */ }
    supabase.from('profiles').update({ explore_seen_at: new Date(now).toISOString() }).eq('id', uid)
  }, [activeTab, loading, exploreSeenAt === undefined])

  async function fetchAll() {
    setLoading(true)
    beginListFetch()
    let finalMy = null, finalPub = null, finalCols = null
    // Signed out: only the public Explore list is loaded; the personal lists stay empty.
    const none = Promise.resolve({ data: [], error: null })
    if (!uid) {
      // Read-only RPC: returns only the starter originals (nothing else private)
      const { data: sampleData } = await supabase.rpc('sample_recipes')
      const rows = sampleData || []
      const ids = [...new Set(rows.map(r => r.user_id).filter(Boolean))]
      let names = {}
      if (ids.length) {
        const { data: pr } = await supabase.from('profiles').select('id, username').in('id', ids)
        names = Object.fromEntries((pr || []).map(p => [p.id, p.username]))
      }
      setSamples(rows.map(r => ({ ...r, author_username: names[r.user_id] || null, is_liked: false })))
    }
    const pubQuery = supabase.from('recipes').select('*').eq('is_public', true)
    const [myRes, pubRes, likesRes, colRes, opensRes, blockRes] = await Promise.all([
      uid ? supabase.from('recipes').select('*')
        .eq('user_id', uid)
        .order('created_at', { ascending: false }) : none,
      (uid ? pubQuery.neq('user_id', uid) : pubQuery)
        .order('created_at', { ascending: false }),
      uid ? supabase.from('likes').select('recipe_id')
        .eq('user_id', uid) : none,
      uid ? supabase.from('collections').select('id, name, description, cover_photo_url, created_at')
        .eq('user_id', uid)
        .order('created_at', { ascending: false }) : none,
      // When I last opened each of my recipes (private table; errors = migration not run yet)
      uid ? supabase.from('recipe_opens').select('recipe_id, opened_at')
        .eq('user_id', uid) : none,
      // Authors I blocked (errors = table not reachable → keep the previous list)
      uid ? supabase.from('blocked_users').select('blocked_id')
        .eq('blocker_id', uid) : none,
    ])
    if (!blockRes.error) blockedRef.current = new Set((blockRes.data || []).map(b => b.blocked_id))
    const blockedIds = blockedRef.current
    if (!myRes.error) {
      const openedAt = new Map((opensRes.data || []).map(o => [o.recipe_id, o.opened_at]))
      finalMy = (myRes.data || []).map(r => ({ ...r, last_opened_at: openedAt.get(r.id) || null }))
      setMyRecipes(finalMy)
    }

    if (!pubRes.error) {
      const pubData  = (pubRes.data || []).filter(r => !blockedIds.has(r.user_id))
      const likedIds = new Set((likesRes.data || []).map(l => l.recipe_id))
      // Fetch author usernames for all public recipe creators in one query
      const authorIds = [...new Set(pubData.map(r => r.user_id).filter(Boolean))]
      let profileMap = {}
      if (authorIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, username')
          .in('id', authorIds)
        if (profilesData) {
          profileMap = Object.fromEntries(profilesData.map(p => [p.id, p.username]))
        }
      }
      // Attach author_username + is_liked to each public recipe
      finalPub = pubData.map(r => ({
        ...r,
        author_username: profileMap[r.user_id] || null,
        is_liked: likedIds.has(r.id),
      }))
      setPublicRecipes(finalPub)
    }

    // ── Collections: fetch member recipe photos + counts in one query ──────
    if (!colRes.error && colRes.data && colRes.data.length > 0) {
      const colData      = colRes.data
      const collectionIds = colData.map(c => c.id)

      const { data: crData } = await supabase
        .from('collection_recipes')
        .select('collection_id, recipes(id, photo_url, name, ingredients, cuisine)')
        .in('collection_id', collectionIds)

      // Group photos + counts by collection_id
      const grouped = {}
      for (const row of crData || []) {
        const cid = row.collection_id
        if (!grouped[cid]) grouped[cid] = { count: 0, photos: [], text: [] }
        grouped[cid].count++
        // Text of every recipe in the collection (name + cuisine + ingredient names) so search can look inside
        if (row.recipes?.name) grouped[cid].text.push(row.recipes.name)
        if (row.recipes?.cuisine) grouped[cid].text.push(row.recipes.cuisine)
        if (Array.isArray(row.recipes?.ingredients)) {
          for (const ing of row.recipes.ingredients) if (ing?.name) grouped[cid].text.push(ing.name)
        }
        if (row.recipes?.photo_url && grouped[cid].photos.length < 4) {
          grouped[cid].photos.push(row.recipes.photo_url)
        }
      }

      finalCols = colData.map(c => ({
        ...c,
        recipe_count: grouped[c.id]?.count  || 0,
        photos:       grouped[c.id]?.photos || [],
        search_text:  (grouped[c.id]?.text || []).join('\n').toLowerCase(),
      }))
      setCollections(finalCols)
    } else if (!colRes.error) {
      finalCols = []
      setCollections([])
    }

    // Remember the lists for a quick return from a recipe — only when everything loaded.
    if (uid && finalMy && finalPub && finalCols) setListCache(uid, { my: finalMy, pub: finalPub, collections: finalCols, blocked: [...blockedIds] })
    setLoading(false)
  }

  async function toggleFavourite(recipe, e) {
    e.stopPropagation()
    const newVal = !recipe.is_favourite
    await supabase.from('recipes').update({ is_favourite: newVal }).eq('id', recipe.id)
    setMyRecipes(prev => prev.map(r => r.id === recipe.id ? { ...r, is_favourite: newVal } : r))
  }

  async function toggleLike(recipe, e) {
    e.stopPropagation()
    if (!uid) { onRequireAccount?.('like', recipe); return }
    const newIsLiked = !recipe.is_liked
    // Optimistic update
    setPublicRecipes(prev => prev.map(r => r.id === recipe.id ? { ...r, is_liked: newIsLiked } : r))
    if (newIsLiked) {
      await supabase.from('likes').insert({ user_id: uid, recipe_id: recipe.id })
    } else {
      await supabase.from('likes').delete()
        .eq('user_id', uid).eq('recipe_id', recipe.id)
    }
  }

  // ── Collection CRUD ───────────────────────────────────────────────────────

  async function handleCreateCollection({ name, description }) {
    const { data, error } = await supabase
      .from('collections')
      .insert({ user_id: uid, name, description: description || null })
      .select().single()
    if (!error && data) {
      setCollections(prev => [{ ...data, recipe_count: 0, photos: [] }, ...prev])
      if (activeTab !== 'collections') onTabChange('collections')
    }
    setModalMode(null)
  }

  async function handleRenameCollection({ name, description, cover }) {
    if (!renameTarget) return
    const patch = { name, description: description || null, cover_photo_url: cover || null }
    const { error } = await supabase
      .from('collections')
      .update(patch)
      .eq('id', renameTarget.id)
    if (!error) {
      setCollections(prev => prev.map(c => c.id === renameTarget.id ? { ...c, ...patch } : c))
    }
    setModalMode(null)
    setRenameTarget(null)
  }

  async function handleSetCollectionCover(cover) {
    if (!coverTarget) return
    const { error } = await supabase
      .from('collections')
      .update({ cover_photo_url: cover || null })
      .eq('id', coverTarget.id)
    if (!error) {
      setCollections(prev => prev.map(c => c.id === coverTarget.id ? { ...c, cover_photo_url: cover || null } : c))
    }
    setCoverTarget(null)
  }

  async function handleDeleteCollection(collection) {
    if (!window.confirm(t('col.confirmDelete', { name: collection.name }))) return
    const { error } = await supabase
      .from('collections')
      .delete()
      .eq('id', collection.id)
    if (!error) {
      setCollections(prev => prev.filter(c => c.id !== collection.id))
    }
  }

  // Derived state
  const q = search.toLowerCase()
  const myFilteredBase      = myRecipes.filter(r => matchesSearch(r, q) && matchesFilters(r))
  const myFavs              = myFilteredBase.filter(r => r.is_favourite)
  const myFiltered          = sortRecipes(myFilteredBase, mySort, { dateOf: r => new Date(r.created_at).getTime(), seed: sortSession.mySeed, locale: lang })
  const pubFiltered         = publicRecipes.filter(r => matchesSearch(r, q) && matchesFilters(r))
  // Explore is one masonry grid, newest-made-public first. The 4 most recently made-public
  // recipes (overall, even while searching/filtering) carry a NEW tag. made_public_at falls back
  // to created_at until the migration has run.
  const publicAt = r => new Date(r.made_public_at || r.created_at).getTime()
  const latestIds = new Set([...publicRecipes].sort((a, b) => publicAt(b) - publicAt(a)).slice(0, 4).map(r => r.id))
  // The 4 newest keep their Newest tag whatever the sort is.
  const pubSorted = sortRecipes(pubFiltered, exploreSort, { dateOf: publicAt, seed: sortSession.exploreSeed, locale: lang })
  const hasNewExplore = typeof exploreSeenAt === 'number' && activeTab !== 'public'
    && (newestPublicAt > exploreSeenAt || publicRecipes.some(r => publicAt(r) > exploreSeenAt))
  const likedPublicFiltered = publicRecipes.filter(r => r.is_liked && matchesSearch(r, q) && matchesFilters(r))
  const allLiked            = [...myFavs, ...likedPublicFiltered]
  // Collections: match the collection's own name / notes, or any recipe inside it (name or ingredient)
  const colFiltered         = !q ? collections : collections.filter(c =>
    (c.name || '').toLowerCase().includes(q) ||
    (c.description || '').toLowerCase().includes(q) ||
    (c.search_text || '').includes(q))
  const hasData             = myRecipes.length > 0 || publicRecipes.length > 0 || collections.length > 0

  function pickMySort(mode) {
    if (mode === 'random') { sortSession.mySeed = Date.now(); setShuffleTick(n => n + 1) }   // picking Random again reshuffles
    onMySortChange?.(mode)
  }
  function pickExploreSort(mode) {
    if (mode === 'random') { sortSession.exploreSeed = Date.now(); setShuffleTick(n => n + 1) }
    sortSession.explore = mode
    setExploreSortState(mode)
  }
  const sortProps = activeTab === 'mine'
    ? { options: MY_SORTS, value: mySort, onChange: pickMySort }
    : activeTab === 'public'
      ? { options: EXPLORE_SORTS, value: exploreSort, onChange: pickExploreSort }
      : null

  /* Phones: like the iOS search bar, search / filter / sort start hidden above the first card.
     Scroll up (or pull down) at the top to reveal them; a half-shown bar snaps open or shut when the
     scroll settles. It stays open while searching or while a filter is on. */
  const searchWrapRef = useRef(null)
  const pageRef = useRef(null)
  // Make the page always tall enough to scroll the bar out of view — otherwise a short list (few
  // collections, an empty tab) can't scroll that far and the bar stays half visible.
  useEffect(() => {
    if (!isPhone) return
    const el = searchWrapRef.current
    const page = pageRef.current
    if (!el || !page) return
    const apply = () => { page.style.minHeight = `calc(100vh + ${el.offsetHeight}px)` }
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(el)
    return () => { ro.disconnect(); page.style.minHeight = '' }
  }, [isPhone])
  const showVisibilityFilter = !!uid && (activeTab === 'mine' || activeTab === 'favourites')
  const visibilityActive = showVisibilityFilter && activeVisibility.length > 0
  const keepSearchOpen = !!search || filtersOpen || activeDietary.length > 0 || activeMealTypes.length > 0 || activeTime.length > 0 || visibilityActive
  const keepOpenRef = useRef(keepSearchOpen)
  keepOpenRef.current = keepSearchOpen

  // Hide on arrival (first load, tab change, coming back from a recipe) — after App's scroll-to-top has run
  useEffect(() => {
    if (!isPhone) return
    let r2
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => {
      const el = searchWrapRef.current
      if (!el || keepOpenRef.current) return
      const h = el.offsetHeight
      if (window.scrollY < h) window.scrollTo(0, h)
    }) })
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2) }
  }, [isPhone, activeTab, hasData])

  // Snap a half-visible bar when scrolling stops
  useEffect(() => {
    if (!isPhone) return
    let timer = null
    let touching = false
    const settle = () => {
      const el = searchWrapRef.current
      if (!el || touching || keepOpenRef.current) return
      const h = el.offsetHeight
      const y = window.scrollY
      if (y > 1 && y < h - 1) window.scrollTo({ top: y > h / 2 ? h : 0, behavior: 'smooth' })
    }
    const queue = () => { clearTimeout(timer); timer = setTimeout(settle, 140) }
    const onStart = () => { touching = true }
    const onEnd = () => { touching = false; queue() }
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchend', onEnd, { passive: true })
    window.addEventListener('touchcancel', onEnd, { passive: true })
    return () => {
      clearTimeout(timer)
      window.removeEventListener('scroll', queue)
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchcancel', onEnd)
    }
  }, [isPhone])

  /* Masonry grid — columns defined in index.css .masonry-grid */

  return (
    <div ref={pageRef} className="min-h-screen" style={{ background: 'var(--cream)' }}>
      <Nav
        onAdd={onAdd}
        onAddCollection={() => setModalMode('create')}
        onProfile={onProfile} onMyPage={onMyPage} username={username}
        isAdmin={isAdmin} adminNewCount={adminNewCount} onAdmin={onAdmin}
        signedIn={!!uid} onSignIn={onSignIn}
      />

      {/* Collection modal — create or edit (name, description, cover).
          Lives at page level so the nav "Add" menu can open it from any tab. */}
      {modalMode && (
        <CollectionEditModal
          title={modalMode === 'create' ? t('col.newTitle') : t('col.editTitle')}
          collectionId={modalMode === 'rename' ? renameTarget?.id : null}
          initial={modalMode === 'rename' ? (renameTarget || {}) : {}}
          onSave={modalMode === 'create' ? handleCreateCollection : handleRenameCollection}
          onClose={() => { setModalMode(null); setRenameTarget(null) }}
        />
      )}
      {coverTarget && (
        <CollectionCoverPicker
          collectionId={coverTarget.id}
          current={coverTarget.cover_photo_url || null}
          onSave={handleSetCollectionCover}
          onClose={() => setCoverTarget(null)}
        />
      )}
      <div ref={searchWrapRef}>
        <SearchBar
          search={search} onSearch={setSearch}
          filtersOpen={filtersOpen}
          onToggleFilters={() => setFiltersOpen(o => !o)}
          hasActiveFilters={activeDietary.length > 0 || activeMealTypes.length > 0 || activeTime.length > 0 || visibilityActive}
          sort={sortProps}
        />
      </div>
      {filtersOpen && (
        <FilterBar
          activeDietary={activeDietary}   onToggleDietary={makeToggle(setActiveDietary)}
          activeMealTypes={activeMealTypes} onToggleMealType={makeToggle(setActiveMealTypes)}
          activeTime={activeTime}           onToggleTime={makeToggle(setActiveTime)}
          visibility={showVisibilityFilter ? {
            active: activeVisibility, onToggle: makeToggle(setActiveVisibility),
            publicCount: myRecipes.filter(r => r.is_public).length,
            privateCount: myRecipes.filter(r => !r.is_public).length,
          } : null}
        />
      )}
      {/* Desktop/tablet: tab row under the top bar. Phones: bottom tab bar + floating Add (thumb-friendly). */}
      {!isPhone && <TabBar active={activeTab} onChange={onTabChange} dots={{ public: hasNewExplore }} />}
      {isPhone && (
        <>
          <BottomNav
            tabs={TABS} active={activeTab} onChange={onTabChange}
            dots={{ public: hasNewExplore }} onAdd={() => (uid ? setAddSheetOpen(true) : onRequireAccount?.('create'))}
          />
          <BottomSheet open={addSheetOpen} onClose={() => setAddSheetOpen(false)} label={t('nav.add')}>
            <SheetRow onClick={() => { setAddSheetOpen(false); onAdd() }}>{t('nav.addRecipe')}</SheetRow>
            <SheetRow last onClick={() => { setAddSheetOpen(false); setModalMode('create') }}>{t('nav.addCollection')}</SheetRow>
          </BottomSheet>
        </>
      )}

      <div className="px-4 pt-6 pb-10 lg:px-10" style={isPhone ? { paddingTop: 16, paddingBottom: BOTTOM_NAV_CLEARANCE } : undefined}>
        {loading && !hasData ? (
          // First load: card-shaped placeholders. A reload while lists are already on screen keeps them visible.
          activeTab === 'collections' ? <CollectionGridSkeleton /> : <RecipeGridSkeleton />
        ) : (
          <>
            {/* ── Signed out: personal tabs invite to create an account ── */}
            {!uid && activeTab !== 'public' && (activeTab === 'favourites' || samples.length > 0) && (
              <div style={{ marginBottom: 20 }}>
                {activeTab === 'collections' && sampleOpen && (
                  <button onClick={() => setSampleOpen(false)} style={{
                    background: 'none', border: 'none', cursor: 'pointer', padding: '4px 0 12px',
                    color: 'var(--text-secondary)', fontFamily: 'var(--font-body)', fontSize: '0.88rem',
                  }}>← {t('guest.samples.back')}</button>
                )}
                <MasonryGrid
                  items={[
                    ...(activeTab === 'favourites' ? []
                      : activeTab === 'collections' && !sampleOpen
                        ? [{ id: '__sample_col__', kind: 'col' }]
                        : samples.map(r => ({ id: r.id, kind: 'recipe', recipe: r }))),
                    { id: '__pitch__', kind: 'pitch' },
                  ]}
                  getKey={it => it.id}
                  estimateHeight={(it, w) => it.kind === 'recipe' ? (it.recipe.photo_url ? w * 1.5 : 170)
                    : it.kind === 'col' ? 194 : 240}
                  renderItem={it => it.kind === 'recipe' ? (
                    <MyRecipeCard recipe={it.recipe} onClick={() => onSelect(it.recipe)}
                      onToggleFavourite={e => { e.stopPropagation(); onRequireAccount?.('like', it.recipe) }} />
                  ) : it.kind === 'col' ? (
                    <CollectionCard readOnly
                      collection={{ id: '__sample__', name: t('guest.samples.colName'), description: t('guest.samples.colDesc'),
                        cover_photo_url: null, recipe_count: samples.length }}
                      onClick={() => setSampleOpen(true)} />
                  ) : (
                    <SignedOutPitch asCard tab={activeTab}
                      onCreate={() => onRequireAccount?.('tab:' + activeTab)} onSignIn={onSignIn} />
                  )}
                />
              </div>
            )}
            {!uid && activeTab !== 'public' && !(activeTab === 'favourites' || samples.length > 0) && (
              <SignedOutPitch
                tab={activeTab}
                onCreate={() => onRequireAccount?.('tab:' + activeTab)}
                onSignIn={onSignIn}
              />
            )}

            {/* ── MY RECIPES TAB ── */}
            {uid && activeTab === 'mine' && (
              myFiltered.length === 0 ? (
                myRecipes.length === 0
                  ? <EmptyMyRecipes onAdd={onAdd} />
                  : <EmptyState title={t('empty.noMatches')} sub={t('empty.tryDifferent')} />
              ) : (
                <MasonryGrid
                  items={myFiltered}
                  getKey={r => r.id}
                  renderItem={recipe => (
                    <MyRecipeCard
                      recipe={recipe}
                      onClick={() => onSelect(recipe)}
                      onToggleFavourite={e => toggleFavourite(recipe, e)}
                    />
                  )}
                />
              )
            )}

            {/* ── FAVOURITES TAB ── */}
            {/* Shows own favourited recipes + public recipes the user has liked */}
            {uid && activeTab === 'favourites' && (
              allLiked.length === 0 ? (
                <EmptyLiked />
              ) : (
                <MasonryGrid
                  items={allLiked}
                  getKey={r => r.id}
                  renderItem={recipe => recipe.user_id === uid ? (
                    <MyRecipeCard
                      recipe={recipe}
                      onClick={() => onSelect(recipe)}
                      onToggleFavourite={e => toggleFavourite(recipe, e)}
                    />
                  ) : (
                    <PublicRecipeCard
                      recipe={recipe}
                      onClick={() => onSelect(recipe)}
                      onToggleLike={e => toggleLike(recipe, e)}
                      onOpenUser={onOpenUser}
                    />
                  )}
                />
              )
            )}

            {/* ── MY COLLECTIONS TAB ── */}
            {uid && activeTab === 'collections' && (
              <>
                {/* Masonry grid — matches recipe card layout and breakpoints exactly */}
                {collections.length > 0 && colFiltered.length === 0 ? (
                  <EmptyState title={t('empty.noMatches')} sub={t('empty.tryDifferent')} />
                ) : (
                <MasonryGrid
                  items={collections.length > 0 ? colFiltered : [{ id: '__new__', isNewCard: true }]}
                  getKey={col => col.id}
                  estimateHeight={(col, w) => col.isNewCard
                    ? w / 2
                    : col.cover_photo_url ? w * 1.5 : 150 + (col.description ? 44 : 0)}
                  renderItem={col => col.isNewCard ? (
                    /* Empty-state card: only until the first collection exists */
                    <EmptyCollectionCard onCreate={() => setModalMode('create')} />
                  ) : (
                    <CollectionCard
                      collection={col}
                      onClick={() => onSelectCollection && onSelectCollection(col)}
                      onRename={() => { setRenameTarget(col); setModalMode('rename') }}
                      onSelectCover={() => setCoverTarget(col)}
                      onDelete={() => handleDeleteCollection(col)}
                    />
                  )}
                />
                )}
              </>
            )}

            {/* ── PUBLIC RECIPES TAB ── */}
            {activeTab === 'public' && (
              pubFiltered.length === 0 ? (
                publicRecipes.length === 0
                  ? <EmptyExplore />
                  : <EmptyState title={t('empty.noMatches')} sub={t('empty.tryDifferent')} />
              ) : (
                <>
                  <MasonryGrid
                    items={pubSorted}
                    getKey={r => r.id}
                    estimateHeight={(r, w) => r.photo_url ? w * 1.5 : 170}
                    renderItem={recipe => (
                      <PublicRecipeCard
                        recipe={recipe}
                        isNew={latestIds.has(recipe.id)}
                        onClick={() => onSelect(recipe)}
                        onToggleLike={e => toggleLike(recipe, e)}
                        onOpenUser={onOpenUser}
                      />
                    )}
                  />
                </>
              )
            )}
          </>
        )}
      </div>
    </div>
  )
}
