/**
 * Orchestrator — the entry point for everything the child says to the companion.
 *
 * 1. Sends the sentence + a small context (screen, character, struggling letters, language)
 *    to the server agent at /api/agent (back/scripts/agentPlugin.js). There an LLM decides which
 *    agent handles it, what to say, and which action to take.
 * 2. If the server agent is not configured or fails, the local brain answers instead.
 *
 * Every decision is returned with the agent's name and a short reason, so the caller can
 * write it to the decision log the parent sees.
 */
import { localBrain, KNOWN_SCREENS, readingPractice } from './localBrain'

const COMMANDS = ['repeat', 'slower', 'simpler', 'confused']

function sanitize(result, lang) {
  if (!result || typeof result.reply !== 'string' || !result.reply.trim()) return null
  const action = result.action || { type: 'none' }
  if (action.type === 'navigate' && !KNOWN_SCREENS.includes(action.to)) action.type = 'none'
  if (action.type === 'command' && !COMMANDS.includes(action.command)) action.type = 'none'
  return {
    agent: result.agent || 'companion',
    reply: result.reply.trim(),
    action,
    reason: result.reason || (lang === 'en' ? 'Server agent decision.' : 'قرار الوكيل.'),
    source: result.source || 'llm',
  }
}

export async function handleUtterance({ text, lang = 'ar', context = {}, history = [], signal } = {}) {
  const practice = readingPractice(text, lang, history)
  if (practice) return practice
  try {
    const res = await fetch('/api/agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, lang, context, history: history.slice(-6) }),
      signal,
    })
    if (res.ok) {
      const clean = sanitize(await res.json(), lang)
      if (clean) return clean
    }
  } catch {
    /* offline / no dev server: fall through */
  }
  return localBrain({ text, lang })
}
