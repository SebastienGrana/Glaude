/**
 * Pure helpers for the glaude Discord channel — no Discord client, no I/O,
 * so they can be unit-tested with `bun test`.
 */

// ---------------------------------------------------------------------------
// Mentions
// ---------------------------------------------------------------------------

/** A Discord user the bot has seen, with every name people may call them by. */
export type Person = {
  id: string
  username: string
  globalName?: string | null
  nick?: string | null
}

/** All the names a person answers to, lowercased, without duplicates. */
export function namesOf(p: Person): string[] {
  const out = new Set<string>()
  for (const n of [p.username, p.globalName, p.nick]) {
    if (!n) continue
    const low = n.toLowerCase()
    out.add(low)
    // "Gabriel Capelli" also answers to "@Gabriel".
    const first = low.split(/\s+/)[0]
    if (first && first !== low) out.add(first)
  }
  return [...out]
}

/** The best name to show a human: nickname, then display name, then username. */
export function displayName(p: Person): string {
  return p.nick || p.globalName || p.username
}

/**
 * Turns `@Name` into a real Discord mention `<@id>` when exactly one known
 * person answers to that name. Unknown or ambiguous names stay as text.
 * Text inside `inline code` or ```code blocks``` is left alone, and so are
 * @everyone / @here (allowed_mentions blocks them anyway).
 */
export function resolveMentions(text: string, people: Iterable<Person>): string {
  const index = new Map<string, string | null>() // name → id, null = ambiguous
  for (const p of people) {
    for (const n of namesOf(p)) {
      const prev = index.get(n)
      index.set(n, prev === undefined || prev === p.id ? p.id : null)
    }
  }
  if (index.size === 0) return text

  // Split on code spans so we never rewrite inside them.
  const parts = text.split(/(```[\s\S]*?```|`[^`\n]*`)/)
  return parts
    .map((part, i) => {
      if (i % 2 === 1) return part // a code span
      // A name may hold dots inside ("velp.dev") but never ends on one,
      // so "@Gabriel." keeps its full stop.
      return part.replace(
        /(^|[^\p{L}\p{N}_<@`])@([\p{L}\p{N}_](?:[\p{L}\p{N}_.]*[\p{L}\p{N}_])?)/gu,
        (whole, lead: string, name: string) => {
          const low = name.toLowerCase()
          if (low === 'everyone' || low === 'here') return whole
          const id = index.get(low)
          return id ? `${lead}<@${id}>` : whole
        },
      )
    })
    .join('')
}

// ---------------------------------------------------------------------------
// Modal submissions and component interactions
// ---------------------------------------------------------------------------

/** One answered field of a submitted modal. */
export type ModalField = {
  custom_id: string
  type: number
  /** Text, radio choice or checkbox state, or the list of chosen values. */
  value: string | boolean | null | string[]
  /** Human-readable form of `value` (user names, file names…). */
  shown: string
}

type Resolved = {
  users?: Record<string, { username?: string; global_name?: string | null }>
  members?: Record<string, { nick?: string | null }>
  roles?: Record<string, { name?: string }>
  channels?: Record<string, { name?: string }>
  attachments?: Record<string, { filename?: string; size?: number; content_type?: string }>
}

/** Turns a list of snowflakes into names using the interaction's `resolved` block. */
export function showValues(type: number, values: string[], resolved: Resolved | undefined): string {
  const r = resolved ?? {}
  return values
    .map(v => {
      const user = r.users?.[v]
      if (user) return `${r.members?.[v]?.nick || user.global_name || user.username} (<@${v}>)`
      const role = r.roles?.[v]
      if (role) return `@${role.name} (<@&${v}>)`
      const chan = r.channels?.[v]
      if (chan) return `#${chan.name} (<#${v}>)`
      const att = r.attachments?.[v]
      if (att) return `${att.filename ?? v} (${att.content_type ?? '?'}, ${Math.round((att.size ?? 0) / 1024)}KB)`
      return v
    })
    .join(', ')
}

/**
 * Walks the `components` tree of a MODAL_SUBMIT and returns every answered
 * field. Works for action rows (old layout) and labels (new layout), and for
 * every input type: text, selects, file upload, radio, checkbox group, checkbox.
 */
export function collectModalFields(components: unknown, resolved?: Resolved): ModalField[] {
  const out: ModalField[] = []
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const n of node) walk(n)
      return
    }
    if (!node || typeof node !== 'object') return
    const c = node as Record<string, unknown>
    if (typeof c.custom_id === 'string' && ('value' in c || 'values' in c)) {
      const type = Number(c.type ?? c.component_type ?? 0)
      if ('values' in c && Array.isArray(c.values)) {
        const values = c.values.map(String)
        out.push({ custom_id: c.custom_id, type, value: values, shown: showValues(type, values, resolved) || '(rien)' })
      } else {
        const v = c.value as string | boolean | null
        const shown = v === null || v === '' ? '(vide)' : v === true ? 'oui' : v === false ? 'non' : String(v)
        out.push({ custom_id: c.custom_id, type, value: v, shown })
      }
    }
    if ('component' in c) walk(c.component)
    if ('components' in c) walk(c.components)
  }
  walk(components)
  return out
}

/**
 * Finds the human label of every input of a modal definition, keyed by
 * custom_id. A Label (type 18) carries the text; an old-style Text Input
 * carries its own `label`.
 */
export function modalLabels(modal: unknown): Map<string, string> {
  const out = new Map<string, string>()
  const walk = (node: unknown, label?: string): void => {
    if (Array.isArray(node)) {
      for (const n of node) walk(n, label)
      return
    }
    if (!node || typeof node !== 'object') return
    const c = node as Record<string, unknown>
    const own = typeof c.label === 'string' ? c.label : undefined
    if (typeof c.custom_id === 'string' && (label || own)) out.set(c.custom_id, (label ?? own)!)
    if (Number(c.type) === 18) walk(c.component, own)
    else {
      if ('component' in c) walk(c.component, label)
      if ('components' in c) walk(c.components, label)
    }
  }
  walk(modal)
  return out
}

/** Finds the label (or emoji) of the button or select a user clicked, in the message's component tree. */
export function componentLabel(components: unknown, customId: string): string | undefined {
  let found: string | undefined
  const walk = (node: unknown): void => {
    if (found) return
    if (Array.isArray(node)) {
      for (const n of node) walk(n)
      return
    }
    if (!node || typeof node !== 'object') return
    const c = node as Record<string, unknown>
    if (c.custom_id === customId) {
      const emoji = (c.emoji as { name?: string } | undefined)?.name
      const label = typeof c.label === 'string' ? c.label : typeof c.placeholder === 'string' ? c.placeholder : undefined
      found = [emoji, label].filter(Boolean).join(' ') || customId
      return
    }
    for (const key of ['components', 'component', 'accessory']) if (key in c) walk(c[key])
  }
  walk(components)
  return found
}

/** Applies `fn` to the message `content` and to every Text Display (type 10) content in the tree. */
export function mapTextContent(payload: Record<string, unknown>, fn: (s: string) => string): Record<string, unknown> {
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk)
    if (!node || typeof node !== 'object') return node
    const c = { ...(node as Record<string, unknown>) }
    if (Number(c.type) === 10 && typeof c.content === 'string') c.content = fn(c.content)
    for (const key of ['components', 'component', 'accessory']) if (key in c) c[key] = walk(c[key])
    return c
  }
  const out = { ...payload }
  if (typeof out.content === 'string') out.content = fn(out.content)
  if (out.components) out.components = walk(out.components)
  return out
}

// ---------------------------------------------------------------------------
// Raw API gate
// ---------------------------------------------------------------------------

export type ApiTarget =
  | { kind: 'channel'; channelId: string; bare: boolean }
  | { kind: 'guild'; guildId: string }
  | { kind: 'commands'; applicationId: string; guildId: string }
  | { kind: 'refused'; reason: string }

/**
 * Classifies a raw Discord API path so the server can check it against the
 * allowlist. Only three families are allowed:
 *   /channels/{id}/…                          (an allowlisted chat or its thread)
 *   /guilds/{id}/…                            (read-only)
 *   /applications/{app}/guilds/{id}/commands… (slash commands of an allowed guild)
 */
export function classifyApiPath(path: string): ApiTarget {
  if (!path.startsWith('/')) return { kind: 'refused', reason: 'path must start with /' }
  const clean = path.split('?')[0]!
  if (clean.includes('..') || clean.includes('//')) return { kind: 'refused', reason: 'path must not contain .. or //' }
  const seg = clean.split('/').filter(Boolean)
  if (seg[0] === 'channels' && /^\d+$/.test(seg[1] ?? '')) {
    return { kind: 'channel', channelId: seg[1]!, bare: seg.length === 2 }
  }
  if (seg[0] === 'guilds' && /^\d+$/.test(seg[1] ?? '')) {
    return { kind: 'guild', guildId: seg[1]! }
  }
  if (seg[0] === 'applications' && seg[2] === 'guilds' && seg[4] === 'commands' && /^\d+$/.test(seg[1] ?? '') && /^\d+$/.test(seg[3] ?? '')) {
    return { kind: 'commands', applicationId: seg[1]!, guildId: seg[3]! }
  }
  return { kind: 'refused', reason: 'only /channels/{id}/…, GET /guilds/{id}/… and /applications/{app}/guilds/{id}/commands… are allowed' }
}

/** Discord channel types that hold threads but no messages of their own. */
const FORUM_TYPES = new Set([15, 16]) // GuildForum, GuildMedia

/**
 * The allowlist key that gates a raw API call on a guild channel.
 * Returns the parent id for a thread (a forum post included), the channel's
 * own id for a text channel, a forum or a media channel, and undefined for
 * anything else (category, voice…), which the gate then refuses.
 */
export function apiChannelKey(ch: {
  id: string
  type: number
  parentId?: string | null
  textBased: boolean
  thread: boolean
}): string | undefined {
  if (ch.thread) return ch.parentId ?? ch.id
  if (ch.textBased || FORUM_TYPES.has(ch.type)) return ch.id
  return undefined
}

/** Fields a raw PATCH may change on a forum post itself: pin it, set its tags. */
const FORUM_POST_FIELDS = new Set(['flags', 'applied_tags'])

/**
 * Why a raw PATCH on a channel itself (path /channels/{id}) is refused, or
 * null when it is allowed. Only a forum post may be patched, and only its
 * `flags` (pin) and `applied_tags`; any other channel, or any other field
 * (name, archived, locked…), is refused with the offending field named.
 */
export function barePatchRefusal(body: unknown, forumPost: boolean): string | null {
  if (!forumPost) return 'editing or deleting the channel itself is not allowed'
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return 'body must be an object'
  const extra = Object.keys(body).filter((k) => !FORUM_POST_FIELDS.has(k))
  if (extra.length) return `on a forum post, only flags and applied_tags may change, not: ${extra.join(', ')}`
  return null
}

/**
 * Whether a message in a forum post reaches the bot without a mention: true
 * when the post carries one of the group's `answerTags` (forum tag ids).
 * False when no tag is configured, or outside a forum post (no tags).
 */
export function answersWithoutMention(appliedTags: readonly string[] | undefined, answerTags: readonly string[] | undefined): boolean {
  if (!appliedTags?.length || !answerTags?.length) return false
  return appliedTags.some((t) => answerTags.includes(t))
}

/** One line, at most `max` characters — for excerpts that land in a tag attribute. */
export function oneLine(s: string, max: number): string {
  const flat = s.replace(/[\r\n]+/g, ' ⏎ ')
  return flat.length > max ? flat.slice(0, max - 1) + '…' : flat
}
