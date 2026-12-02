import React, { useEffect, useState } from 'react'

/* ─── MASONRY GRID ──────────────────────────────────────────────────────────
   Columns: 2 → 3 at 768px → 4 at 1024px, 0.75rem gap.
   Cards are dealt out ROW BY ROW: item 1 goes in column 1, item 2 in column 2,
   item 3 in column 3 … then the next row starts again in column 1. So the list
   order (e.g. newest first) reads left → right, then the next row, while each
   column still stacks its cards tightly (the masonry look).

   (Plain CSS columns fill one column top-to-bottom first, which reads in
   column order instead. `estimateHeight` is accepted for older call sites but
   no longer needed, because the column no longer depends on card height.)    */
const GAP = 12

function columnsFor(viewportWidth) {
  return viewportWidth >= 1024 ? 4 : viewportWidth >= 768 ? 3 : 2
}

export default function MasonryGrid({ items, getKey, renderItem }) {
  const [cols, setCols] = useState(() => columnsFor(window.innerWidth))

  useEffect(() => {
    function onResize() { setCols(columnsFor(window.innerWidth)) }
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const columns = Array.from({ length: cols }, () => [])
  items.forEach((item, i) => columns[i % cols].push(item))

  return (
    <div style={{ display: 'flex', gap: GAP, alignItems: 'flex-start' }}>
      {columns.map((col, i) => (
        <div key={i} style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', gap: GAP }}>
          {col.map(item => <div key={getKey(item)}>{renderItem(item)}</div>)}
        </div>
      ))}
    </div>
  )
}
