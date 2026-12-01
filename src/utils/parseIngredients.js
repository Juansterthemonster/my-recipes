/**
 * Mi Sazón — paste-ingredients parser
 *
 * Turns a pasted block of text (one ingredient per line) into the shape the
 * recipe form edits: groups of { name, amount, optional }.
 *
 *   "2 cups flour"            → amount "2 cups",      name "flour"
 *   "3 cloves garlic, minced" → amount "3 cloves",    name "garlic, minced"
 *   "1 1/2 tsp salt"          → amount "1 1/2 tsp",   name "salt"
 *   "Salt to taste"           → amount "to taste",    name "Salt"
 *   "Juice of 1 lemon"        → amount "",            name "Juice of 1 lemon"
 *   "Sauce:" / "[Sauce]"      → starts a new group labelled "Sauce"
 *   "Flour: 2 cups"           → amount "2 cups",      name "Flour"   (name first, then amount)
 *   "Salt – a pinch"          → amount "a pinch",     name "Salt"
 *
 * Understands English, French and Spanish units. Anything it can't split
 * cleanly goes whole into `name` with an empty amount — the preview lets the
 * user fix it before it reaches the recipe.
 */

const VULGAR = '¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞'
// One number: mixed ("1 1/2", "1½"), fraction ("1/2"), decimal ("2.5", "2,5"), vulgar ("½")
const NUM = `(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?\\s?[${VULGAR}]?|[${VULGAR}])`
const RANGE_WORD = '(?:-|–|—|to|à|a|al)'
const QTY_RE = new RegExp(`^(${NUM}(?:\\s*${RANGE_WORD}\\s*${NUM})?)`, 'i')

// Units — longest/multiword forms first so "cuillères à soupe" beats "cuillères"
const UNITS = [
  // multiword (fr / es)
  'cuill[eè]res? [àa] soupe', 'cuill[eè]res? [àa] caf[ée]', 'cuill[eè]res? [àa] th[ée]',
  'cuill[eè]r[ée]es? [àa] soupe', 'cuill[eè]r[ée]es? [àa] caf[ée]', 'cuill[eè]r[ée]es? [àa] th[ée]',
  'c[àa][sc]\\.?',
  'c\\. ?[àa] ?(?:soupe|s|caf[ée]|th[ée]|c)\\.?', 'cucharadas? soperas?', 'cucharaditas?', 'cucharadas?',
  'fl\\.? oz', 'fluid ounces?',
  // English
  'teaspoons?', 'tablespoons?', 'tsps?\\.?', 'tbsps?\\.?', 'tbs\\.?', 'cups?', 'ounces?', 'oz\\.?', 'pounds?', 'lbs?\\.?',
  'grams?', 'kilograms?', 'kgs?', 'milliliters?', 'millilitres?', 'liters?', 'litres?', 'mls?', 'gr?\\.?', 'l',
  'pinch(?:es)?', 'dash(?:es)?', 'cloves?', 'cans?', 'tins?', 'slices?', 'pieces?', 'bunch(?:es)?', 'sprigs?',
  'sticks?', 'packages?', 'pkgs?\\.?', 'packets?', 'handfuls?', 'heads?', 'stalks?', 'cubes?', 'jars?', 'bottles?',
  'c\\.?',
  // French
  'tasses?', 'gousses?', 'pinc[ée]es?', 'bo[iî]tes?', 'conserves?', 'tranches?', 'morceaux?', 'bottes?', 'brins?',
  'paquets?', 'poign[ée]es?', 'onces?', 'livres?', 'grammes?', 'litres?', 'cl', 'dl', 'filets?',
  'kilogrammes?', 'millilitres?', 'centilitres?', 'd[ée]cilitres?', 'tiges?', 'feuilles?', 'branches?', 'rondelles?',
  'sachets?', 'pots?', 'verres?', 'bouquets?', 'gouttes?', 'bocaux?', 'barquettes?', 'quartiers?', 't[êe]tes?',
  'carr[ée]s?', 'b[âa]tons?', 'noisettes?', 'cubes?',
  // Spanish
  'tazas?', 'dientes?', 'pizcas?', 'latas?', 'rebanadas?', 'rodajas?', 'piezas?', 'manojos?', 'ramas?', 'ramitas?',
  'paquetes?', 'pu[ñn]ados?', 'onzas?', 'libras?', 'gramos?', 'kilos?', 'cabezas?', 'barras?', 'botellas?',
  'kilogramos?', 'mililitros?', 'litros?', 'cucharillas?', 'cucharas?', 'tallos?', 'hojas?', 'cdas?\\.?', 'cdtas?\\.?',
]
const UNIT_RE = new RegExp(`^\\s*(${UNITS.join('|')})(?=[\\s.,;:)/]|$)`, 'i')

const LEAD_BULLET_RE = /^\s*(?:[▢☐□✓✔◯○●]\s*|[-*•▪◦·–—]+\s+|\d+[.)]\s+)/
const OF_RE = /^\s*(?:de l['’]|(?:of|de la|del|de|du|des)\s+|d['’])/i
const PAREN_RE = /^\s*(\([^)]*\))/
const OPTIONAL_RE = /\s*[([]?\b(?:optional|optionnel(?:le)?|facultatif|facultative|opcional)\b[)\]]?\s*/i
const TO_TASTE_RE = /[,\s-]*\b(to taste|au go[uû]t|al gusto|as needed|selon le go[uû]t|seg[uú]n sea necesario)\b\.?\s*$/i
// "Rice: 2 bowls", "Salt – a pinch": the name comes first, then the amount after a colon or spaced dash
const NAME_FIRST_RE = /^(.*?\S)\s*(?::|\s[-–—]\s)\s*(.+)$/
const LOOSE_AMOUNT_RE = /^(?:(?:an?|une?|un|una|some|un peu(?: de)?)\s+)?(?:pinch(?:es)?|dash(?:es)?|handful|splash|knob|pinc[ée]e|poign[ée]e|pizca|pu[ñn]ado|chorrito)\b|^(?:to taste|au go[uû]t|al gusto|as needed|selon le go[uû]t|seg[uú]n sea necesario)\b/i
const LOOSE_QTY_RE = /^\s*(?:(?:an?|une?|un|una|some|un peu de)\s+)?(pinch(?:es)?|dash(?:es)?|handful|splash|knob|pincée|pincee|poignée|poignee|pizca|puñado|punado|chorrito)\s*(?:of|de|d['’])?\s+/i

const TITLE_RE = /^(?:ingredients?|ingr[ée]dients?|ingredientes)\s*:?$/i

function clean(s) {
  return s.replace(/\s+/g, ' ').replace(/^[\s,;:.-]+/, '').replace(/[\s,;]+$/, '').trim()
}

/** Is this line a group heading such as "Sauce:" or "For the dough"? */
function groupLabel(line) {
  const bracket = line.trim().match(/^\[([^\]]{1,40})\]$/) || line.trim().match(/^(?:#{1,6}\s+|\*\*)([^*]{1,40}?)(?:\*\*)?:?$/)
  if (bracket) return clean(bracket[1])
  if (/^(?:for the|for|pour la|pour le|pour les|pour l['’]|para la|para el|para los|para las|para)\s+[^\d:]{1,35}$/i.test(line.trim())) return clean(line.trim())
  const m = line.match(/^\s*(?:for the |pour la |pour le |pour les |para la |para el |para )?([^:]{1,40}):\s*$/i)
  if (!m || /^\d/.test(line.trim())) return null
  return clean(line.trim().replace(/:\s*$/, ''))
}

export function parseIngredientLine(raw) {
  let line = raw.replace(/⁄/g, '/').replace(LEAD_BULLET_RE, '').trim()
  if (!line) return null

  let optional = false
  if (OPTIONAL_RE.test(line)) { optional = true; line = clean(line.replace(OPTIONAL_RE, ' ')) }

  // "salt to taste", "poivre au goût"
  const taste = line.match(TO_TASTE_RE)
  if (taste && !QTY_RE.test(line)) {
    const name = clean(line.replace(TO_TASTE_RE, ''))
    return { name, amount: taste[1].toLowerCase(), optional }
  }

  // "a pinch of salt"
  const loose = line.match(LOOSE_QTY_RE)
  if (loose) {
    const name = clean(line.slice(loose[0].length))
    return { name, amount: clean(loose[0].replace(/\s*(?:of|de|d['’])\s*$/i, '')), optional }
  }

  const q = line.match(QTY_RE)
  if (!q) {
    const np = line.match(/^(.*?\S)\s*\(([^)]+)\)\s*$/)
    if (np && (QTY_RE.test(np[2].trim()) || LOOSE_AMOUNT_RE.test(np[2].trim()))) return { name: clean(np[1]), amount: clean(np[2]), optional }
    const nf = line.match(NAME_FIRST_RE)
    if (nf && (QTY_RE.test(nf[2]) || LOOSE_AMOUNT_RE.test(nf[2].trim()))) {
      const name = clean(nf[1])
      if (name) return { name, amount: clean(nf[2]), optional }
    }
    return { name: clean(line), amount: '', optional }
  }

  let rest = line.slice(q[0].length)
  const parts = [clean(q[1])]

  // "1 (14 oz) can tomatoes"
  const paren = rest.match(PAREN_RE)
  if (paren) { parts.push(paren[1]); rest = rest.slice(paren[0].length) }

  // number must be followed by a space, unit or end ("2eggs" is unusual → treat as is)
  const unit = rest.match(UNIT_RE)
  if (unit) { parts.push(unit[1].trim()); rest = rest.slice(unit[0].length) }
  const paren2 = rest.match(PAREN_RE)
  if (unit && paren2 && /\d/.test(paren2[1])) { parts.push(paren2[1]); rest = rest.slice(paren2[0].length) }

  // glued quantity+unit with nothing else, e.g. "200g" handled by UNIT_RE (\s* prefix)
  rest = rest.replace(OF_RE, '')
  const name = clean(rest)
  if (!name) return { name: clean(line), amount: '', optional }   // number only → keep whole line as name
  return { name, amount: parts.join(' '), optional }
}

/** Parse a pasted block → [{ label, items: [{ name, amount, optional }] }] */
export function parseIngredientText(text) {
  const groups = []
  let current = null
  const start = label => { current = { label, items: [] }; groups.push(current) }

  for (const raw of String(text || '').split(/\r?\n/)) {
    if (!raw.trim()) continue
    if (TITLE_RE.test(raw.trim())) continue   // a bare "Ingredients" title is not an ingredient
    const label = groupLabel(raw.replace(LEAD_BULLET_RE, ''))
    if (label) { start(label); continue }
    const item = parseIngredientLine(raw)
    if (!item) continue
    if (!current) start('')
    current.items.push(item)
  }
  return groups.filter(g => g.items.length > 0)
}
