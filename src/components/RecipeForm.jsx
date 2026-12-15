import { useState, useRef, useEffect } from 'react'
import { DndContext, closestCenter, pointerWithin, rectIntersection, PointerSensor, MouseSensor, TouchSensor, KeyboardSensor, useSensor, useSensors, useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy, rectSortingStrategy, sortableKeyboardCoordinates, arrayMove } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { supabase } from '../supabase'
import { toMins, fromMins } from './TimePicker'
import { compressImage, snapshotFile } from '../utils/compressImage'
import { ON_IMAGE_PILL, ON_IMAGE_ROUND, onImageHover } from '../utils/glass'
import { uploadToR2 } from '../utils/uploadToR2'
import { useI18n, tagLabel } from '../i18n'
import PasteIngredientsModal from './PasteIngredientsModal'
import PasteStepsModal from './PasteStepsModal'

// Generates a UUID, falling back to a manual v4 implementation when
// crypto.randomUUID isn't available — it requires a secure context (HTTPS or
// localhost), so it's missing when testing over the local network at a plain
// http://<lan-ip> address (e.g. from a phone during WiFi dev). Using this
// everywhere instead of calling crypto.randomUUID() directly means adding a
// photo — or saving a brand-new recipe — doesn't crash during that kind of testing.
function newId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0
    const v = c === 'x' ? r : (r & 0x3 | 0x8)
    return v.toString(16)
  })
}

// One ingredient row. `id` only exists in the form (so a row can be dragged); it is never saved.
function newItem(fields = {}) {
  return { id: newId(), name: '', amount: '', optional: false, ...fields }
}

// Must match the MAX_PHOTOS check in Detail.jsx's handlePhotoUpload — same
// cap, enforced on both places a photo can be added to a recipe.
const MAX_PHOTOS = 6

// Buckets a recipe's flat `ingredients` array (each item optionally carrying
// a `group` string) into the shape the form edits: an array of named groups,
// each with its own ingredient rows. Groups are ordered by first appearance
// of their label, so a legacy recipe with no `group` keys at all collapses
// back into exactly one unlabeled group — identical to the pre-groups UI.
function groupsFromFlat(flat) {
  if (!flat?.length) {
    return [{ id: newId(), label: '', items: [newItem()] }]
  }
  const groups = []
  const byLabel = new Map()
  for (const item of flat) {
    const label = item.group || ''
    let g = byLabel.get(label)
    if (!g) {
      g = { id: newId(), label, items: [] }
      byLabel.set(label, g)
      groups.push(g)
    }
    g.items.push(newItem({ name: item.name, amount: item.amount, optional: item.optional || false }))
  }
  return groups
}

/* ─── DRAGGABLE INGREDIENT ROW ─────────────────────────────────────────────────
   Wraps one row; children(handle) renders the row with the drag handle where it belongs.
   Mouse, touch and keyboard (focus the handle, Space to pick up, arrows to move, Space to drop). */
function SortableIngredient({ id, children }) {
  const { t } = useI18n()
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })
  const handle = (
    <button
      type="button" ref={setActivatorNodeRef} {...attributes} {...listeners}
      aria-label={t('form.dragIngredient')} title={t('form.dragIngredient')}
      style={{
        width: 20, height: 34, padding: 0, background: 'none', border: 'none',
        cursor: isDragging ? 'grabbing' : 'grab', touchAction: 'none',
        color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
    >
      <svg width="12" height="18" viewBox="0 0 12 18" fill="currentColor" aria-hidden="true">
        <circle cx="3" cy="3" r="1.6" /><circle cx="9" cy="3" r="1.6" />
        <circle cx="3" cy="9" r="1.6" /><circle cx="9" cy="9" r="1.6" />
        <circle cx="3" cy="15" r="1.6" /><circle cx="9" cy="15" r="1.6" />
      </svg>
    </button>
  )
  return (
    <div ref={setNodeRef} style={{
      transform: CSS.Translate.toString(transform), transition,
      position: 'relative', zIndex: isDragging ? 2 : 'auto',
      opacity: isDragging ? 0.85 : 1,
      background: isDragging ? 'var(--surface)' : 'transparent',
      borderRadius: 10, boxShadow: isDragging ? '0 8px 24px rgba(6,30,39,0.18)' : 'none',
    }}>
      {children(handle)}
    </div>
  )
}

// A group's list of rows; also a drop target so a row can land at the end of (or in) any group.
function GroupDropList({ id, children }) {
  const { setNodeRef } = useDroppable({ id })
  return <div ref={setNodeRef} style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 34 }}>{children}</div>
}

/* One photo tile: drag anywhere on it to reorder; star button makes it the cover. */
function SortablePhoto({ photo, index, onRemove, onMakeCover }) {
  const { t } = useI18n()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: photo.key })
  const isCover = index === 0
  return (
    <div
      ref={setNodeRef} {...attributes} {...listeners}
      onContextMenu={e => e.preventDefault()}
      style={{
        position: 'relative', width: '100%', aspectRatio: '1 / 1', borderRadius: 10, overflow: 'hidden',
        transform: CSS.Translate.toString(transform), transition,
        zIndex: isDragging ? 20 : 'auto', cursor: isDragging ? 'grabbing' : 'grab',
        touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none',
        boxShadow: isDragging ? '0 10px 24px rgba(6,30,39,0.35)' : 'none',
        outline: isCover ? '2px solid var(--green-primary)' : '1px solid var(--border-soft)',
        outlineOffset: isCover ? 1 : 0, opacity: isDragging ? 0.92 : 1,
      }}
    >
      <img src={photo.preview} alt={t('form.photoAlt', { n: index + 1 })} draggable={false}
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', pointerEvents: 'none' }} />
      {isCover ? (
        <span style={{ ...ON_IMAGE_PILL, position: 'absolute', left: 6, bottom: 6, padding: '8px 12px', fontSize: '0.72rem', cursor: 'default', background: 'rgba(0,0,0,0.4)' }}>
          {t('form.cover')}
        </span>
      ) : (
        <button type="button" onClick={() => onMakeCover(photo.key)}
          onPointerDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()}
          style={{ ...ON_IMAGE_PILL, position: 'absolute', left: 6, bottom: 6, padding: '8px 12px', fontSize: '0.72rem' }}
          {...onImageHover}>
          {t('form.makeCoverShort')}
        </button>
      )}
      <button type="button" onClick={() => onRemove(photo.key)} aria-label={t('form.removePhoto')}
        onPointerDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()}
        style={{ ...ON_IMAGE_ROUND, position: 'absolute', top: 6, right: 6 }} {...onImageHover}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>
      </button>
    </div>
  )
}

/* ─── PHOTO UPLOAD CARD ─────────────────────────────────────────────────────── */
function PhotoGridUpload({ photos, onFilesAdded, onFilesDropped, onRemove, onReorder, onMakeCover, fileInputRef }) {
  const { t } = useI18n()
  const photoSensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  function onPhotoDragEnd({ active, over }) {
    if (!over || active.id === over.id) return
    onReorder(active.id, over.id)
  }
  // Desktop: drag image files from a folder onto this card. Only reacts to real files, so
  // dragging text or ingredient lines never lights it up.
  const [dragging, setDragging] = useState(false)
  const depth = useRef(0)
  const hasFiles = e => Array.from(e.dataTransfer?.types || []).includes('Files')
  const full = photos.length >= MAX_PHOTOS
  const dropProps = {
    onDragEnter: e => { if (!hasFiles(e)) return; e.preventDefault(); depth.current++; setDragging(true) },
    onDragOver: e => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = full ? 'none' : 'copy' },
    onDragLeave: e => { if (!hasFiles(e)) return; depth.current = Math.max(0, depth.current - 1); if (!depth.current) setDragging(false) },
    onDrop: e => {
      if (!hasFiles(e)) return
      e.preventDefault(); depth.current = 0; setDragging(false)
      const imgs = Array.from(e.dataTransfer.files || []).filter(f => /^image\//.test(f.type))
      if (imgs.length && !full) onFilesDropped(imgs)
    },
  }
  return (
    <div {...dropProps} style={{ position: 'relative' }}>
      {dragging && (
        <div style={{
          position: 'absolute', inset: -8, zIndex: 5, pointerEvents: 'none',
          background: 'var(--green-tint)', border: '2px dashed var(--green-primary)', borderRadius: 12,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--green-primary)', fontSize: '0.88rem', fontWeight: 500, fontFamily: 'var(--font-body)',
        }}>{full ? t('form.photosFull') : t('form.dropPhotos')}</div>
      )}
      <label style={{
        display: 'block', fontSize: '0.68rem', fontWeight: 500, letterSpacing: '0.08em',
        textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: 10,
        fontFamily: 'var(--font-body)',
      }}>{photos.length > 1 ? t('form.photos') : t('form.photo')}</label>

      {/* Hidden file input — accepts multiple photos at once */}
      <input
        ref={fileInputRef}
        type="file" accept="image/*" multiple
        onChange={onFilesAdded}
        style={{ display: 'none' }}
      />

      {photos.length > 0 ? (
        <div>
          <DndContext sensors={photoSensors} collisionDetection={closestCenter} onDragEnd={onPhotoDragEnd}>
            <SortableContext items={photos.map(p => p.key)} strategy={rectSortingStrategy}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))', gap: 10, maxWidth: 460 }}>
                {photos.map((p, i) => (
                  <SortablePhoto key={p.key} photo={p} index={i} onRemove={onRemove} onMakeCover={onMakeCover} />
                ))}
                {photos.length < MAX_PHOTOS && (
                  <button
                    type="button" onClick={() => fileInputRef.current?.click()}
                    aria-label={t('form.addAnotherPhoto')}
                    style={{
                      width: '100%', aspectRatio: '1 / 1', background: 'var(--cream)', border: '2px dashed var(--border)',
                      borderRadius: 10, cursor: 'pointer', display: 'flex', flexDirection: 'column',
                      alignItems: 'center', justifyContent: 'center', gap: 4,
                      color: 'var(--text-secondary)', fontFamily: 'var(--font-body)', fontSize: '0.7rem',
                      transition: 'border-color 150ms, color 150ms',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--green-primary)'; e.currentTarget.style.color = 'var(--green-primary)' }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-secondary)' }}
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    {t('form.addMore')}
                  </button>
                )}
              </div>
            </SortableContext>
          </DndContext>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)', marginTop: 10, fontFamily: 'var(--font-body)' }}>
            {photos.length}/{MAX_PHOTOS}{photos.length > 1 ? ` · ${t(window.matchMedia?.('(pointer: coarse)').matches ? 'form.photoHintTouch' : 'form.photoHint')}` : ''}
          </p>
        </div>
      ) : (
        <button
          type="button" onClick={() => fileInputRef.current?.click()}
          style={{
            width: '100%', height: 120,
            background: 'var(--cream)', border: '2px dashed var(--border)',
            borderRadius: 8, cursor: 'pointer',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            gap: 8, color: 'var(--text-secondary)', fontFamily: 'var(--font-body)',
            transition: 'border-color 150ms, color 150ms',
          }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--green-primary)'; e.currentTarget.style.color = 'var(--green-primary)' }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-secondary)' }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="3" ry="3" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
          <span style={{ fontSize: '0.82rem' }}>{t('form.addPhotos')}</span>
        </button>
      )}
    </div>
  )
}

const inp = {
  width:'100%', background:'var(--surface)', border:'1.5px solid var(--border)',
  borderRadius:8, fontFamily:'var(--font-body)', fontSize:'1rem',
  color:'var(--text-primary)', padding:'10px 14px', outline:'none',
  transition:'border-color 180ms'
}
const lbl = {
  display:'block', fontSize:'0.68rem', fontWeight:500, letterSpacing:'0.08em',
  textTransform:'uppercase', color:'var(--text-secondary)', marginBottom:6,
  fontFamily:'var(--font-body)'
}
const card = {
  background:'var(--surface)', borderRadius:'var(--r-lg)',
  border:'1px solid var(--border-soft)', padding:'20px'
}

function focus(e) { e.target.style.borderColor = 'var(--border-focus)' }
function blur(e)  { e.target.style.borderColor = 'var(--border)' }

function TimeBox({ val, onChange, unit }) {
  return (
    <div style={{ position:'relative', width:72 }}>
      <input
        type="number" min="0" value={val}
        onChange={e => onChange(e.target.value)}
        placeholder="0" onFocus={focus} onBlur={blur}
        style={{ ...inp, width:72, padding:'10px 22px 10px 10px', fontSize:'0.9rem' }}
      />
      <span style={{
        position:'absolute', right:8, top:'50%', transform:'translateY(-50%)',
        fontSize:'0.7rem', color:'var(--text-tertiary)', pointerEvents:'none'
      }}>{unit}</span>
    </div>
  )
}

/* ─── TIME + SERVES ───────────────────────────────────────────────────────────
   Order (v1.1 update): Serves | Prep time | Total time
   Grid template flips to [auto_1fr_1fr] so Serves (compact) comes first.
   Mobile: single column, stacked. sm+: 3-col side by side.
*/
function TimeSection({ aH, setAH, aM, setAM, tMinH, setTMinH, tMinM, setTMinM, serves, setServes }) {
  const { t } = useI18n()
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr_1fr] gap-6 items-start">

      {/* Serves — first, compact auto-width column */}
      <div>
        <label style={lbl}>{t('form.serves')}</label>
        <p style={{ fontSize:'0.68rem', color:'var(--text-secondary)', fontFamily:'var(--font-body)', marginBottom:10 }}>
          {t('form.portions')}
        </p>
        <input
          type="number" min="1" value={serves}
          onChange={e => setServes(e.target.value)}
          placeholder="—" onFocus={focus} onBlur={blur}
          style={{ ...inp, width:72, padding:'10px 10px', fontSize:'0.9rem', textAlign:'center' }}
        />
      </div>

      {/* Prep time — second */}
      <div>
        <label style={lbl}>{t('form.prepTime')}</label>
        <p style={{ fontSize:'0.68rem', color:'var(--text-secondary)', fontFamily:'var(--font-body)', marginBottom:10 }}>
          {t('form.handsOn')}
        </p>
        <div style={{ display:'flex', gap:8 }}>
          <TimeBox val={aH} onChange={setAH} unit="h" />
          <TimeBox val={aM} onChange={setAM} unit="m" />
        </div>
      </div>

      {/* Total time — third */}
      <div>
        <label style={lbl}>{t('form.totalTime')}</label>
        <p style={{ fontSize:'0.68rem', color:'var(--text-secondary)', fontFamily:'var(--font-body)', marginBottom:10 }}>
          {t('form.startToFinish')}
        </p>
        <div style={{ display:'flex', gap:8 }}>
          <TimeBox val={tMinH} onChange={setTMinH} unit="h" />
          <TimeBox val={tMinM} onChange={setTMinM} unit="m" />
        </div>
      </div>

    </div>
  )
}

export default function RecipeForm({ recipe, onBack, onSave, session }) {
  const { t } = useI18n()
  const isEdit = !!recipe
  const [name, setName]               = useState(recipe?.name || '')
  const [description, setDescription] = useState(recipe?.description || '')

  const ai = fromMins(recipe?.active_time_mins)
  const ti = fromMins(recipe?.total_time_min)
  const [aH, setAH]       = useState(ai.hours   || '')
  const [aM, setAM]       = useState(ai.minutes || '')
  const [tMinH, setTMinH] = useState(ti.hours   || '')
  const [tMinM, setTMinM] = useState(ti.minutes || '')
  const [serves, setServes]   = useState(recipe?.serves  || '')
  const [cuisine, setCuisine] = useState(recipe?.cuisine || '')
  // Single-select: dietary is one string (or '' for none). DB still receives an array.
  const [dietary, setDietary] = useState(recipe?.dietary?.[0] || '')
  const [mealType, setMealType] = useState(
    Array.isArray(recipe?.meal_type) ? recipe.meal_type
    : recipe?.meal_type ? [recipe.meal_type]
    : []
  )
  const [ingredientGroups, setIngredientGroups] = useState(() => groupsFromFlat(recipe?.ingredients))
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteStepsOpen, setPasteStepsOpen] = useState(false)
  const [steps, setSteps]     = useState(recipe?.steps?.join('\n') || '')
  const [isPublic, setIsPublic] = useState(recipe?.is_public || false)
  const initialPhotoUrls = recipe?.photos?.length ? recipe.photos : (recipe?.photo_url ? [recipe.photo_url] : [])
  const [photos, setPhotos] = useState(
    initialPhotoUrls.map((url, i) => ({ key: `existing-${i}`, url, file: null, preview: url }))
  )
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState('')
  const ingRefs        = useRef({})  // keyed by "groupIdx:itemIdx"
  const pendingFocusRef = useRef(null)

  // After a new ingredient row is committed to the DOM, focus its name input
  // and scroll it into view — without jarring scroll jumps.
  useEffect(() => {
    if (pendingFocusRef.current === null) return
    const idx = pendingFocusRef.current
    pendingFocusRef.current = null
    const el = ingRefs.current[idx]
    if (el) {
      el.focus({ preventScroll: true })
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  })
  const fileInputRef = useRef(null)

  function handlePhotosAdded(e) { return addPhotoFiles(Array.from(e.target.files || [])) }
  async function addPhotoFiles(picked) {
    if (!picked.length) return
    // Copy into memory now — picker handles on Android can expire before Save
    const files = await Promise.all(picked.map(snapshotFile))
    setPhotos(p => {
      const room = MAX_PHOTOS - p.length
      if (room <= 0) return p
      return [
        ...p,
        ...files.slice(0, room).map(file => ({
          key: newId(), url: null, file, preview: URL.createObjectURL(file),
        })),
      ]
    })
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function reorderPhotos(fromKey, toKey) {
    setPhotos(p => {
      const from = p.findIndex(x => x.key === fromKey), to = p.findIndex(x => x.key === toKey)
      return from < 0 || to < 0 ? p : arrayMove(p, from, to)
    })
  }
  function makeCover(key) {
    setPhotos(p => {
      const i = p.findIndex(x => x.key === key)
      return i <= 0 ? p : [p[i], ...p.slice(0, i), ...p.slice(i + 1)]
    })
  }
  function removePhotoAt(key) {
    setPhotos(p => p.filter(ph => ph.key !== key))
  }

  function updateIng(gi, ii, field, value) {
    setIngredientGroups(gs => {
      const next = [...gs]
      const items = [...next[gi].items]
      items[ii] = { ...items[ii], [field]: value }
      next[gi] = { ...next[gi], items }
      return next
    })
  }
  function addIng(gi) {
    pendingFocusRef.current = `${gi}:${ingredientGroups[gi].items.length}`  // key the new row will get
    setIngredientGroups(gs => {
      const next = [...gs]
      next[gi] = { ...next[gi], items: [...next[gi].items, newItem()] }
      return next
    })
  }
  function removeIng(gi, ii) {
    setIngredientGroups(gs => {
      if (gs[gi].items.length <= 1) return gs
      const next = [...gs]
      next[gi] = { ...next[gi], items: next[gi].items.filter((_, idx) => idx !== ii) }
      return next
    })
  }
  function updateGroupLabel(gi, label) {
    setIngredientGroups(gs => {
      const next = [...gs]
      next[gi] = { ...next[gi], label }
      return next
    })
  }
  // Merge pasted ingredients: replace an untouched/empty list; otherwise a single
  // unlabeled pasted group joins the last group and labeled groups are appended.
  // Pasted steps go after whatever is already written — one line per numbered step
  function mergePastedIngredients(parsed) {
    if (!parsed?.length) return
    setIngredientGroups(gs => {
      const isBlank = gs.every(g => !g.label.trim() && g.items.every(it => !it.name.trim() && !it.amount.trim()))
      const toGroup = g => ({ id: newId(), label: g.label, items: g.items.map(it => newItem(it)) })
      if (isBlank) return parsed.map(toGroup)
      if (parsed.length === 1 && !parsed[0].label) {
        const next = [...gs]
        const last = next.length - 1
        const kept = next[last].items.filter(it => it.name.trim() || it.amount.trim())
        next[last] = { ...next[last], items: [...kept, ...parsed[0].items.map(it => newItem(it))] }
        return next
      }
      return [...gs, ...parsed.map(toGroup)]
    })
  }
  function appendPastedSteps(list) {
    if (!list?.length) return
    setSteps(cur => (cur.trim() ? cur.replace(/\s+$/, '') + '\n' : '') + list.join('\n'))
  }
  function addPastedSteps(list, extraGroups) {
    appendPastedSteps(list)
    mergePastedIngredients(extraGroups)
    setPasteStepsOpen(false)
  }
  function addPastedIngredients(parsed, extraSteps) {
    mergePastedIngredients(parsed)
    appendPastedSteps(extraSteps)
    setPasteOpen(false)
  }
  function addGroup() {
    setIngredientGroups(gs => [...gs, { id: newId(), label: '', items: [newItem()] }])
  }
  function removeGroup(gi) {
    setIngredientGroups(gs => gs.length > 1 ? gs.filter((_, idx) => idx !== gi) : gs)
  }

  /* ── Drag to reorder ingredient rows (within a group or into another group) ──
     Rows are dragged by their handle only, so scrolling and typing work as usual on phones.
     A group's list is also a drop target (id "group:<id>"), so a row can be dropped at its end. */
  const dragSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const groupIndexOf = (gs, id) => {
    const key = String(id)
    if (key.startsWith('group:')) return gs.findIndex(g => `group:${g.id}` === key)
    return gs.findIndex(g => g.items.some(it => it.id === key))
  }
  // Which row (or group) is the dragged row over? Prefer a row: when the pointer is over a group's
  // list but between rows, pick that group's nearest row, so rows can be dropped between others.
  function ingredientCollision(args) {
    const pointerHits = pointerWithin(args)
    const hits = pointerHits.length ? pointerHits : rectIntersection(args)
    const first = hits[0]?.id
    if (first != null && String(first).startsWith('group:')) {
      const group = ingredientGroups.find(g => `group:${g.id}` === String(first))
      const rowIds = new Set((group?.items || []).map(it => it.id))
      if (rowIds.size) {
        const nearest = closestCenter({ ...args, droppableContainers: args.droppableContainers.filter(c => rowIds.has(c.id)) })
        if (nearest.length) return nearest
      }
      return hits
    }
    return hits.length ? hits : closestCenter(args)
  }
  // Hovering over another group: move the row there right away, so the list makes room for it.
  function handleDragOver({ active, over }) {
    if (!over) return
    setIngredientGroups(gs => {
      const from = groupIndexOf(gs, active.id), to = groupIndexOf(gs, over.id)
      if (from < 0 || to < 0 || from === to) return gs
      const item = gs[from].items.find(it => it.id === active.id)
      const targetItems = gs[to].items
      const overIdx = targetItems.findIndex(it => it.id === over.id)
      const at = overIdx < 0 ? targetItems.length : overIdx
      const next = [...gs]
      next[from] = { ...gs[from], items: gs[from].items.filter(it => it.id !== active.id) }
      next[to] = { ...gs[to], items: [...targetItems.slice(0, at), item, ...targetItems.slice(at)] }
      return next
    })
  }
  function handleDragEnd({ active, over }) {
    setIngredientGroups(gs => {
      let next = gs
      if (over) {
        const gi = groupIndexOf(gs, active.id)
        if (gi >= 0 && gi === groupIndexOf(gs, over.id)) {
          const items = gs[gi].items
          const from = items.findIndex(it => it.id === active.id)
          const to = items.findIndex(it => it.id === over.id)
          if (from >= 0 && to >= 0 && from !== to) {
            next = [...gs]
            next[gi] = { ...gs[gi], items: arrayMove(items, from, to) }
          }
        }
      }
      // A group whose last row was dragged away keeps one empty row, like a new group.
      return next.some(g => g.items.length === 0)
        ? next.map(g => (g.items.length ? g : { ...g, items: [newItem()] }))
        : next
    })
  }

  async function handleSave() {
    if (!name.trim()) { setError(t('form.errName')); return }
    setSaving(true); setError('')

    // For new recipes, generate the UUID now so the storage path and DB row
    // share the same ID from the start — photo can never be matched to the
    // wrong recipe even if something goes wrong mid-save.
    const recipeId = isEdit ? recipe.id : newId()

    // Upload any newly-added photos — compress to WebP first. Existing
    // (already-uploaded) photos just carry their URL straight through, in
    // the order they appear — the first photo is always the cover.
    const finalPhotos = []
    for (const p of photos) {
      if (p.url) { finalPhotos.push(p.url); continue }
      try {
        const compressed = await compressImage(p.file)
        let thumbBlobs = null
        try {
          thumbBlobs = {
            640: await compressImage(p.file, { maxDimension: 640, quality: 0.90 }),
            960: await compressImage(p.file, { maxDimension: 960, quality: 0.90 }),
            1280: await compressImage(p.file, { maxDimension: 1280, quality: 0.90 }),
          }
        } catch (e) { console.warn('Thumbnail generation failed', e) }
        finalPhotos.push(await uploadToR2(compressed, recipeId, thumbBlobs))
      } catch (e) {
        console.error('Photo upload failed:', e)
        setError(t('form.errPhotos', { reason: e?.message ? ` (${e.message})` : '' }))
        setSaving(false)
        return
      }
    }

    const payload = {
      name: name.trim(), description: description.trim() || null,
      active_time_mins: toMins(aH, aM),
      total_time_min:   toMins(tMinH, tMinM),
      total_time_max:   null,
      serves:  serves  ? parseInt(serves)  : null,
      cuisine: cuisine.trim() || null,
      dietary: dietary ? [dietary] : [],
      meal_type: mealType.length > 0 ? mealType : null,
      ingredients: ingredientGroups.flatMap(g => {
        const label = g.label.trim() || null
        return g.items.filter(i => i.name.trim()).map(i => ({
          name: i.name.trim(), amount: i.amount.trim(), optional: i.optional || false, group: label,
        }))
      }),
      steps: steps.split('\n').map(s => s.trim()).filter(Boolean),
      is_public: isPublic,
      photos: finalPhotos,
      photo_url: finalPhotos[0] || null,
    }
    let err
    try {
      if (isEdit) {
        // Mark as modified if this recipe was copied from a public one
        if (recipe.copied_from) payload.is_modified = true
        ;({ error:err } = await supabase.from('recipes').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', recipe.id))
        // supabase_migration_sort.sql not run yet → the column doesn't exist; save without it
        if (err && /updated_at/.test(err.message || '')) {
          ;({ error:err } = await supabase.from('recipes').update(payload).eq('id', recipe.id))
        }
      } else {
        ({ error:err } = await supabase.from('recipes').insert({ ...payload, id: recipeId, user_id: session.user.id }))
      }
    } catch (e) {
      err = e
    }
    setSaving(false)
    if (err) {
      console.error('Save recipe failed:', err)
      setError(t('form.errGeneric'))
      return
    }
    onSave()
  }

  return (
    <div className="min-h-screen" style={{ background:'var(--cream)' }}>

      {/* Nav — matches app background, Dark Teal text/buttons */}
      <div
        style={{ background: 'var(--cream)' }}
        className="
          px-5 py-[14px] flex items-center justify-between sticky top-0 z-10
          lg:w-screen lg:-ml-[max(0px,calc((100vw-1400px)/2))]
          lg:pl-[max(40px,calc((100vw-1400px)/2+40px))]
          lg:pr-[max(40px,calc((100vw-1400px)/2+40px))]
        "
      >
        {/* Title — left */}
        <span style={{
          fontFamily:'var(--font-body)', fontSize:'1.1rem',
          fontWeight:600, color:'var(--text-primary)'
        }}>{isEdit ? t('form.editRecipe') : t('form.newRecipe')}</span>

        {/* Cancel + Save — right, together */}
        <div style={{ display:'flex', gap:8, alignItems:'center' }}>
          {/* Cancel — secondary: Dark Teal outline */}
          <button onClick={onBack} style={{
            background:'transparent', color:'var(--text-primary)',
            border:'1.5px solid var(--green-primary)',
            borderRadius:'var(--r-full)', fontFamily:'var(--font-body)',
            fontSize:'0.82rem', fontWeight:400, padding:'9px 22px',
            cursor:'pointer',
          }}>{t('col.cancel')}</button>

          {/* Save — primary: Dark Teal fill */}
          <button onClick={handleSave} disabled={saving}
            style={{
              background:'var(--green-primary)', color:'var(--on-primary-white)',
              border:'none', borderRadius:'var(--r-full)',
              fontFamily:'var(--font-body)', fontSize:'0.82rem',
              fontWeight:600, padding:'9px 22px',
              cursor:'pointer', opacity: saving ? 0.6 : 1,
            }}>
            {saving ? t('col.saving') : t('col.save')}
          </button>
        </div>
      </div>

      {/* ── Form body ──────────────────────────────────────────────────────────
          Mobile:  single column, top-to-bottom
          Desktop: two columns — metadata left, content right (v1.1)
            Left:  Name + Notes · Cuisine / Dietary / Meal type · Time + Serves
            Right: Ingredients · Steps
      */}
      <div className="mx-4 mt-4 pb-10 lg:mx-10">
        {/* Error — Ruby Red (#a31621) is reserved exclusively for error/danger states */}
        {error && (
          <div style={{
            background:'var(--danger-bg-soft)', border:'1px solid var(--danger-border)', color:'var(--danger-strong)',
            fontSize:'0.85rem', padding:'12px 16px', borderRadius:8,
            fontFamily:'var(--font-body)', marginBottom:12
          }}>{error}</div>
        )}

        <div className="lg:grid lg:grid-cols-2 lg:gap-x-5 lg:items-start">

          {/* ── LEFT COLUMN (metadata) ── */}
          <div className="flex flex-col gap-3">

            {/* Name + Notes */}
            <div style={card} className="space-y-4">
              <div>
                <label style={lbl}>{t('form.name')}</label>
                <input type="text" value={name} onChange={e => setName(e.target.value)}
                  placeholder={t('form.namePlaceholder')} style={inp} onFocus={focus} onBlur={blur} />
              </div>
              <div>
                <label style={lbl}>{t('form.notes')}</label>
                <textarea value={description} onChange={e => setDescription(e.target.value)}
                  placeholder={t('form.notesPlaceholder')} rows={3}
                  style={{ ...inp, resize:'none', lineHeight:1.6 }} onFocus={focus} onBlur={blur} />
              </div>
            </div>

            {/* Photo — below name/notes */}
            <div style={card}>
              <PhotoGridUpload
                photos={photos}
                onFilesAdded={handlePhotosAdded}
                onFilesDropped={addPhotoFiles}
                onRemove={removePhotoAt}
                onReorder={reorderPhotos}
                onMakeCover={makeCover}
                fileInputRef={fileInputRef}
              />
            </div>

            {/* Cuisine + Dietary + Meal type */}
            <div style={card}>
              <div style={{ marginBottom:16 }}>
                <label style={lbl}>{t('form.cuisine')}</label>
                <input type="text" value={cuisine} onChange={e => setCuisine(e.target.value)}
                  placeholder={t('form.cuisinePlaceholder')}
                  style={inp} onFocus={focus} onBlur={blur} />
              </div>
              {/* Dietary — Amber Gold active state, single-select (radio behaviour).
                  Clicking an active option deselects it; clicking another replaces it.
                  DB receives a one-item array (or empty) to stay schema-compatible. */}
              <div style={{ marginBottom:16 }}>
                <label style={lbl}>{t('form.dietary')}</label>
                <p style={{ fontSize:'0.72rem', color:'var(--text-tertiary)', fontFamily:'var(--font-body)', marginBottom:8, marginTop:2 }}>
                  {t('form.selectOne')}
                </p>
                <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
                  {['Vegetarian','Vegan','Pescatarian','Gluten free','Keto'].map(opt => {
                    const active = dietary === opt
                    return (
                      <button key={opt} type="button"
                        onClick={() => setDietary(active ? '' : opt)}
                        style={{
                          padding:'6px 14px', borderRadius:'var(--r-full)',
                          fontFamily:'var(--font-body)', fontSize:'0.78rem',
                          fontWeight: active ? 600 : 400, cursor:'pointer', transition:'all 180ms',
                          border:     active ? '1.5px solid var(--amber-accent)' : '1.5px solid var(--border)',
                          background: active ? 'var(--amber-pale)'             : 'var(--surface)',
                          color:      active ? 'var(--amber-text)'             : 'var(--text-secondary)',
                        }}
                      >{tagLabel(t, 'dietary', opt)}</button>
                    )
                  })}
                </div>
              </div>

              {/* Meal type — Graphite active state (#2c302e) */}
              <div>
                <label style={lbl}>{t('form.mealType')}</label>
                <p style={{ fontSize:'0.72rem', color:'var(--text-tertiary)', fontFamily:'var(--font-body)', marginBottom:8, marginTop:2 }}>
                  {t('form.selectAll')}
                </p>
                <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
                  {['Breakfast','Lunch','Dinner','Appetizer','Dessert','Snack','Side','Sauce'].map(opt => {
                    const active = mealType.includes(opt)
                    return (
                      <button key={opt} type="button"
                        onClick={() => setMealType(active ? mealType.filter(m => m !== opt) : [...mealType, opt])}
                        style={{
                          padding:'6px 14px', borderRadius:'var(--r-full)',
                          fontFamily:'var(--font-body)', fontSize:'0.78rem',
                          fontWeight: active ? 600 : 400, cursor:'pointer', transition:'all 180ms',
                          border:     active ? '1.5px solid var(--graphite)' : '1.5px solid var(--border)',
                          background: active ? 'var(--graphite-bg)'             : 'var(--surface)',
                          color:      active ? 'var(--graphite)'             : 'var(--text-secondary)',
                        }}
                      >{tagLabel(t, 'meal', opt)}</button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Time + Serves */}
            <div style={card}>
              <TimeSection
                aH={aH} setAH={setAH} aM={aM} setAM={setAM}
                tMinH={tMinH} setTMinH={setTMinH} tMinM={tMinM} setTMinM={setTMinM}
                serves={serves} setServes={setServes}
              />
            </div>

          </div>
          {/* ── end LEFT COLUMN ── */}

          {/* ── RIGHT COLUMN (content) — mt-3 on mobile, no margin on desktop ── */}
          <div className="flex flex-col gap-3 mt-3 lg:mt-0">

            {/* Ingredients
                CSS Grid for the input rows (v1.1): all Name columns align, all
                Amount columns align, remove buttons align — cleaner than per-row flex.
                gridColumn:'1 / -1' on the optional label spans all three columns.

                Groups (v4): ingredientGroups is normally a single unlabeled
                group and the form looks exactly like the pre-groups UI — the
                group-name field and "Remove group" control only appear once
                there's more than one group, so a simple recipe's form is
                unchanged until you actually add a second list.
            */}
            <div style={card}>
              <div style={{ display:'flex', alignItems:'baseline', justifyContent:'space-between', gap:12, marginBottom:16 }}>
                <label style={{ ...lbl, marginBottom:0 }}>{t('form.ingredients')}</label>
                <button type="button" onClick={() => setPasteOpen(true)}
                  style={{ fontSize:'0.78rem', fontWeight:500, color:'var(--green-primary)', background:'none',
                    border:'none', cursor:'pointer', fontFamily:'var(--font-body)', padding:0, textDecoration:'underline',
                    textDecorationStyle:'dotted', textUnderlineOffset:3 }}>
                  {t('paste.button')}
                </button>
              </div>
              {pasteOpen && (
                <PasteIngredientsModal onAdd={addPastedIngredients} onClose={() => setPasteOpen(false)} />
              )}

              <DndContext sensors={dragSensors} collisionDetection={ingredientCollision}
                onDragOver={handleDragOver} onDragEnd={handleDragEnd}>
              <div style={{ display:'flex', flexDirection:'column', gap:24 }}>
                {ingredientGroups.map((group, gi) => (
                  <div key={group.id}>
                    {ingredientGroups.length > 1 && (
                      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:12 }}>
                        <input
                          type="text" value={group.label}
                          onChange={e => updateGroupLabel(gi, e.target.value)}
                          placeholder={t('form.groupPlaceholder', { n: gi + 1 })}
                          style={{ ...inp, fontSize:'0.82rem', padding:'7px 10px', fontWeight:600, flex:1 }}
                          onFocus={focus} onBlur={blur}
                        />
                        <button type="button" onClick={() => removeGroup(gi)}
                          style={{ fontSize:'0.72rem', color:'var(--text-tertiary)', background:'none',
                            border:'none', cursor:'pointer', fontFamily:'var(--font-body)', whiteSpace:'nowrap' }}
                          onMouseEnter={e => e.target.style.color='var(--text-secondary)'}
                          onMouseLeave={e => e.target.style.color='var(--text-tertiary)'}>
                          {t('form.removeGroup')}
                        </button>
                      </div>
                    )}

                    <SortableContext id={`group:${group.id}`} items={group.items.map(it => it.id)} strategy={verticalListSortingStrategy}>
                    <GroupDropList id={`group:${group.id}`}>
                      {group.items.map((ing, ii) => (
                        <SortableIngredient key={ing.id} id={ing.id}>{handle => (<>
                          <div style={{
                            display:'grid',
                            gridTemplateColumns:'20px 1fr 82px 22px',
                            columnGap:6,
                            alignItems:'center',
                          }}>
                            {handle}
                            <input
                              ref={el => ingRefs.current[`${gi}:${ii}`] = el}
                              type="text" value={ing.name}
                              onChange={e => updateIng(gi, ii, 'name', e.target.value)}
                              placeholder={t('form.ingredient')}
                              style={{ ...inp, fontSize:'0.9rem', padding:'9px 11px' }}
                              onFocus={focus} onBlur={blur}
                            />
                            <input
                              type="text" value={ing.amount}
                              onChange={e => updateIng(gi, ii, 'amount', e.target.value)}
                              placeholder={t('form.amount')}
                              style={{ ...inp, fontSize:'0.9rem', padding:'9px 11px' }}
                              onFocus={focus} onBlur={blur}
                            />
                            {group.items.length > 1 ? (
                              <button onClick={() => removeIng(gi, ii)} style={{
                                color:'var(--border)', background:'none', border:'none',
                                cursor:'pointer', fontSize:'1.2rem', lineHeight:1,
                                width:22, flexShrink:0, textAlign:'center'
                              }}>×</button>
                            ) : <div />}
                          </div>
                          <label style={{
                            display:'flex', alignItems:'center', gap:8, cursor:'pointer',
                            width:'fit-content', marginLeft:28, marginTop:8
                          }}>
                            <input type="checkbox" checked={ing.optional || false}
                              onChange={e => updateIng(gi, ii, 'optional', e.target.checked)}
                              style={{ width:16, height:16, accentColor:'var(--green-primary)', cursor:'pointer', flexShrink:0 }} />
                            <span style={{ fontSize:'0.78rem', color:'var(--text-secondary)', fontFamily:'var(--font-body)' }}>
                              {t('form.optional')}
                            </span>
                          </label>
                        </>)}</SortableIngredient>
                      ))}
                    </GroupDropList>
                    </SortableContext>

                    <button type="button" onClick={() => addIng(gi)}
                      style={{ marginTop:12, fontSize:'0.82rem', color:'var(--text-secondary)',
                        background:'none', border:'none', cursor:'pointer', fontFamily:'var(--font-body)' }}
                      onMouseEnter={e => e.target.style.color='var(--green-primary)'}
                      onMouseLeave={e => e.target.style.color='var(--text-secondary)'}>
                      {t('form.addIngredient')}
                    </button>
                  </div>
                ))}
              </div>
              </DndContext>

              <button type="button" onClick={addGroup}
                style={{
                  marginTop:20, fontSize:'0.78rem', color:'var(--text-tertiary)',
                  background:'none', border:'none', cursor:'pointer', fontFamily:'var(--font-body)',
                  borderTop:'1px dashed var(--border-soft)', paddingTop:14, width:'100%', textAlign:'left',
                }}
                onMouseEnter={e => e.target.style.color='var(--green-primary)'}
                onMouseLeave={e => e.target.style.color='var(--text-tertiary)'}>
                {t('form.addGroup')}
              </button>
            </div>

            {/* Steps */}
            <div style={card}>
              <div style={{ display:'flex', alignItems:'baseline', justifyContent:'space-between', gap:12, marginBottom:10 }}>
                <label style={{ ...lbl, marginBottom:0 }}>{t('form.steps')}</label>
                <button type="button" onClick={() => setPasteStepsOpen(true)}
                  style={{ fontSize:'0.78rem', fontWeight:500, color:'var(--green-primary)', background:'none',
                    border:'none', cursor:'pointer', fontFamily:'var(--font-body)', padding:0, textDecoration:'underline',
                    textDecorationStyle:'dotted', textUnderlineOffset:3 }}>
                  {t('pasteSteps.button')}
                </button>
              </div>
              {pasteStepsOpen && (
                <PasteStepsModal onAdd={addPastedSteps} onClose={() => setPasteStepsOpen(false)} />
              )}
              <textarea value={steps} onChange={e => setSteps(e.target.value)} rows={6}
                placeholder={t('form.stepsPlaceholder')}
                style={{ ...inp, resize:'none', lineHeight:1.65 }} onFocus={focus} onBlur={blur}
              />
              <p style={{ fontSize:'0.72rem', color:'var(--text-tertiary)', marginTop:6, fontFamily:'var(--font-body)' }}>
                {t('form.stepsHint')}
              </p>
            </div>

          </div>
          {/* ── end RIGHT COLUMN ── */}

        </div>

        {/* Make recipe public — last section; matches two-column width on desktop */}
        <div className="lg:grid lg:grid-cols-2 lg:gap-x-5" style={{ marginTop: 12 }}>
        <div style={{ ...card, display:'flex', alignItems:'center', justifyContent:'space-between', gap:16 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ ...lbl, marginBottom:2 }}>{t('form.makePublic')}</div>
            <p style={{ fontSize:'0.78rem', color:'var(--text-secondary)', fontFamily:'var(--font-body)', margin:0, lineHeight:1.5 }}>
              {t('form.publicHint')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsPublic(p => !p)}
            aria-label={isPublic ? t('form.makePrivateLabel') : t('form.makePublicLabel')}
            style={{
              width:44, height:26, borderRadius:13, flexShrink:0,
              background: isPublic ? 'var(--green-primary)' : 'var(--border)',
              border:'none', cursor:'pointer', position:'relative',
              transition:'background 200ms',
            }}
          >
            <span style={{
              position:'absolute', top:3,
              left: isPublic ? 21 : 3,
              width:20, height:20, borderRadius:'50%',
              background:'var(--surface)',
              transition:'left 200ms',
              boxShadow:'0 1px 3px rgba(0,0,0,0.2)',
            }} />
          </button>
        </div>
        </div>{/* end two-column wrapper */}

        {/* Bottom actions removed — Cancel + Save live in the sticky nav header */}
        <div style={{ height: 8 }} />
      </div>
    </div>
  )
}
