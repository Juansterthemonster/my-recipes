// Glass look shared by the round buttons and the pill buttons (Edit, Add, profile, filter, sort…)
export const GLASS = {
  background: 'linear-gradient(145deg, var(--glass-a), var(--glass-b))',
  backdropFilter: 'blur(10px) saturate(1.5)',
  WebkitBackdropFilter: 'blur(10px) saturate(1.5)',
  border: '1px solid var(--glass-edge)',
  boxShadow: '0 0 0 1px var(--glass-ring), 0 3px 10px var(--glass-drop), inset 0 1px 0 var(--glass-inset)',
}

// iOS-style frosted glass for dialogs (spotlight tour card, "what's new" sheet): see-through, strongly
// blurred, bright edge. Fill only — add the border/shadow where it is used.
export const FROST_FILL = {
  background: 'var(--frost-fill)',   // flat, so the tour triangle matches the card exactly
  backdropFilter: 'blur(28px) saturate(1.9)',
  WebkitBackdropFilter: 'blur(28px) saturate(1.9)',
}
export const FROST_EDGE = 'var(--frost-edge)'
export const FROST_DIM = 'var(--frost-dim)'

// Buttons that sit ON TOP OF PHOTOS ("Use as cover", heart, remove ×). See docs/design/DESIGN.md → "CTAs on images".
// Spread it, then add position/offsets. Pill = text buttons, round = icon-only. Hover: ON_IMAGE_HOVER.
export const ON_IMAGE_BTN = {
  background: 'rgba(0,0,0,0.24)',
  backdropFilter: 'blur(12px)',
  WebkitBackdropFilter: 'blur(12px)',
  border: 'none', cursor: 'pointer', color: '#fff',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  transition: 'background 150ms, color 150ms',
}
export const ON_IMAGE_PILL = {
  ...ON_IMAGE_BTN, gap: 6, padding: '9px 14px', borderRadius: 'var(--r-full)',
  fontFamily: 'var(--font-body)', fontSize: '0.78rem', fontWeight: 500, lineHeight: 1,
}
export const ON_IMAGE_ROUND = { ...ON_IMAGE_BTN, width: 32, height: 32, borderRadius: '50%', padding: 0 }
export const onImageHover = {
  onMouseEnter: e => { e.currentTarget.style.background = 'rgba(0,0,0,0.42)' },
  onMouseLeave: e => { e.currentTarget.style.background = 'rgba(0,0,0,0.24)' },
}
