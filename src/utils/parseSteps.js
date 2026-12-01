/* Simple (no AI) splitter for pasted instructions. Also what we fall back to whenever AI can't be used.
   Goal: a SHORT list of clear steps — each line becomes a numbered step in the app, so we never make one step per
   sentence. Returns string[].

   1. Remove headings ("Instructions", "Method", "Preparación"…), "Step 3" labels, bullets and numbering.
   2. Work out where steps begin: numbered items, else blank-line paragraphs, else lines (hard-wrapped lines are re-joined).
   3. Long blocks are cut at sentence ends into chunks of roughly 150–300 characters; tiny leftovers are merged. */

const HEADING_RE = /^[\s#*_[(]*(?:instructions?|directions?|method|preparation|procedure|steps?|how to make(?: it)?|make it|instrucciones|preparaci[oó]n|procedimiento|m[eé]todo|pasos|elaboraci[oó]n|pr[eé]paration|[eé]tapes|marche [àa] suivre|r[eé]alisation)[\s:\])*_#.]*$/i
const STEP_WORD_ONLY_RE = /^[\s#*_[(]*(?:step|paso|[eé]tape)\s*\d{1,2}[\s:.\])*_#-]*$/i
const NUMBER_RE = /^\s*(?:(?:step|paso|[eé]tape)\s*)?\d{1,2}\s*(?:[.):]|\s[-–—])\s*(?=\S)/i
const BULLET_RE = /^\s*[•▪●◦·▢☐✓✔*]\s+|^\s*[-–—]\s+/
const END_RE = /[.!?:;)"”»]\s*$/

const TARGET = 150    // start a new step once the current one is at least this long
const MIN_STEP = 14   // shorter than this ("Serve.", "Enjoy!") is merged into the previous step

function sentences(text) {
  return text
    .replace(/([.!?]["')\]”»]*)\s+(?=[A-ZÁÉÍÓÚÑÀÂÇÈÊËÎÏÔÛÙÜ¿¡0-9"“«])/g, '$1\u0001')
    .split('\u0001').map(s => s.trim()).filter(Boolean)
}

function chunk(text) {
  const parts = sentences(text)
  if (parts.length <= 1) return [text]
  const out = []
  let cur = ''
  for (const s of parts) {
    if (cur && cur.length >= TARGET) { out.push(cur); cur = '' }
    cur = cur ? `${cur} ${s}` : s
  }
  if (cur) out.push(cur)
  return out
}

export function parseStepsText(raw) {
  const lines = String(raw || '').replace(/\r/g, '').split('\n').map(l => l.replace(/\s+$/, ''))

  // 1. tidy each line, remembering which ones started a numbered/bulleted item or were blank
  const rows = []   // { text, numbered, blank }
  for (const l of lines) {
    if (!l.trim()) { rows.push({ text: '', blank: true }); continue }
    if (HEADING_RE.test(l) || STEP_WORD_ONLY_RE.test(l)) continue
    let text = l.trim(), numbered = false
    if (NUMBER_RE.test(text)) { text = text.replace(NUMBER_RE, ''); numbered = true }
    else if (BULLET_RE.test(text)) { text = text.replace(BULLET_RE, ''); numbered = true }
    text = text.replace(/^[\s*_#]+|[\s*_#]+$/g, '').trim()
    if (text) rows.push({ text, numbered, blank: false })
  }

  const numberedCount = rows.filter(r => r.numbered).length
  const blocks = []
  let cur = null
  const flush = () => { if (cur) { blocks.push(cur); cur = null } }

  if (numberedCount >= 2) {
    // 2a. numbered items start steps; other lines continue the step above
    for (const r of rows) {
      if (r.blank) continue
      if (r.numbered || !cur) { flush(); cur = r.text } else cur += ' ' + r.text
    }
    flush()
  } else {
    const paragraphs = rows.filter(r => r.blank).length > 0
    for (const r of rows) {
      if (r.blank) { if (paragraphs) flush(); continue }
      if (!cur) { cur = r.text; continue }
      // keep lines together when the line above stops mid-sentence (hard-wrapped text), or when paragraphs rule
      const wrapped = !END_RE.test(cur) && /^[a-záéíóúñàâçèêëîïôûùü(]/.test(r.text)
      if (paragraphs || wrapped) cur += ' ' + r.text
      else { flush(); cur = r.text }
    }
    flush()
  }

  // 3. cut long blocks at sentence ends (only when it was not already split into numbered steps)
  let steps = numberedCount >= 2 ? blocks : blocks.flatMap(b => (b.length > 320 || blocks.length === 1) ? chunk(b) : [b])

  // 4. merge tiny leftovers into the step before (or after, for the first one)
  const merged = []
  for (const s of steps) {
    if (merged.length && s.length < MIN_STEP) merged[merged.length - 1] += ' ' + s
    else merged.push(s)
  }
  if (merged.length > 1 && merged[0].length < MIN_STEP) merged.splice(0, 2, merged[0] + ' ' + merged[1])
  return merged.map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean)
}
