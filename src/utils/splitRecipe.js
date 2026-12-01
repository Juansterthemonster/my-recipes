/* Offline helper: when someone pastes a WHOLE recipe, split it at the "Ingredients" / "Method" headings so each part can
   go to its own parser. Returns { ingredients, method } (text) when both headings are found, otherwise null. */
const ING_HEAD = /^[\s#*_[(]*(?:ingredients?|ingredientes|ingr[eé]dients?)[\s:\])*_#.]*$/i
const METHOD_HEAD = /^[\s#*_[(]*(?:instructions?|directions?|method|preparation|procedure|steps?|how to make(?: it)?|instrucciones|preparaci[oó]n|procedimiento|m[eé]todo|pasos|elaboraci[oó]n|pr[eé]paration|[eé]tapes|marche [àa] suivre|r[eé]alisation)[\s:\])*_#.]*$/i

export function splitRecipeText(raw) {
  const lines = String(raw || '').replace(/\r/g, '').split('\n')
  const ing = lines.findIndex(l => ING_HEAD.test(l.trim()))
  const met = lines.findIndex((l, i) => i !== ing && METHOD_HEAD.test(l.trim()))
  if (ing < 0 || met < 0) return null
  const slice = (from, to) => lines.slice(from + 1, to).join('\n').trim()
  const ingredients = ing < met ? slice(ing, met) : slice(ing, lines.length)
  const method = met < ing ? slice(met, ing) : slice(met, lines.length)
  return ingredients && method ? { ingredients, method } : null
}
