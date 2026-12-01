import { supabase } from '../supabase'

/* Smart paste (AI) — client side.
   Consent is per device ('yes' | 'no' | not answered yet), because the pasted text is sent to Anthropic
   (our AI provider) and people must say yes first. Any failure, or a "no", falls back to the simple
   parser in parseIngredients.js, so pasting always works. */

export const AI_DAILY_LIMIT = 15
const KEY = 'sazon:ai-paste'
let memory = null

export function getAiConsent() {
  if (memory) return memory
  try { return localStorage.getItem(KEY) } catch { return null }
}
export function setAiConsent(value) {   // 'yes' | 'no'
  memory = value
  try { localStorage.setItem(KEY, value) } catch { /* memory still holds */ }
}

const fail = (code, detail) => Object.assign(new Error(code), { code, detail })

async function callAI(endpoint, text, timeoutMs) {
  const { data } = await supabase.auth.getSession()
  const token = data?.session?.access_token
  if (!token) throw fail('auth')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text }),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw fail(body.error || String(res.status), body.detail)
    }
    return await res.json()
  } catch (e) {
    throw e.code ? e : fail(e.name === 'AbortError' ? 'timeout' : 'network')
  } finally {
    clearTimeout(timer)
  }
}

const cleanGroups = raw => (raw || []).map(g => ({
  label: g.label || '',
  items: (g.items || []).map(it => ({ name: it.name || '', amount: it.amount || '', optional: !!it.optional })),
})).filter(g => g.items.length)

const cleanSteps = raw => (raw || []).filter(x => typeof x === 'string' && x.trim()).map(x => x.trim())

/** Ask the server to organise pasted text → { groups, steps, remaining } */
export async function parseIngredientsWithAI(text, timeoutMs = 14000) {
  const json = await callAI('/api/parse-ingredients', text, timeoutMs)
  return { groups: cleanGroups(json.groups), steps: cleanSteps(json.steps), remaining: json.remaining }
}

/** Ask the server to turn pasted method text into steps (and optional ingredient groups) → { steps, groups, remaining } */
export async function parseStepsWithAI(text, timeoutMs = 14000) {
  const json = await callAI('/api/parse-steps', text, timeoutMs)
  return { steps: cleanSteps(json.steps), groups: cleanGroups(json.groups), remaining: json.remaining }
}
