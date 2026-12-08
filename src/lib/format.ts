// Turning API values into the words the pages print. One place, because the same
// number appears on several pages. Dates and numbers are formatted in the reader's language
// (`locale()`), and the words around them come from common.json's `time` in that language.

import en from '../../copy/en-GB/common.json'
import { copy, LANGUAGES, locale } from './lang'
import { count, fill } from './copy'

/** The time words, in the current language. Read per call: never at module level. */
const W = () => copy('common', en).time

const KIB = 1024
const UNITS: [number, string][] = [
  [KIB ** 3, 'GiB'],
  [KIB ** 2, 'MiB'],
  [KIB, 'KiB'],
]

const DASH = '—'

function size(n: number | null | undefined, round: (v: number) => string): string {
  if (n === null || n === undefined) return DASH
  for (const [scale, unit] of UNITS) {
    if (n >= scale) return `${round(n / scale)} ${unit}`
  }
  return `${n} B`
}

function trim(v: number): string {
  return v >= 100 ? v.toFixed(0) : v.toFixed(1)
}

/** Compressed sizes, in the units the weight classes are named in. */
export function bytes(n: number | null | undefined): string {
  return size(n, trim)
}

/** A cap is a round number and reads wrong with a decimal point on it. */
export function cap(n: number | null | undefined): string {
  return size(n, (v) => String(Math.round(v)))
}

export function num(n: number | null | undefined): string {
  return n === null || n === undefined ? DASH : n.toLocaleString(locale())
}

/** Ratings are mu − 3σ and are printed to one decimal everywhere. */
export function rating(n: number | null | undefined): string {
  return n === null || n === undefined ? DASH : n.toFixed(1)
}

export function signed(n: number): string {
  return `${n > 0 ? '+' : ''}${n.toFixed(1)}`
}

/** Microseconds as a turn cost. The platform measures no FLOPs: there is no compute cap, and the
 *  turn deadline is the bound. */
export function micros(n: number | null | undefined): string {
  if (n === null || n === undefined) return DASH
  if (n >= 1e6) return fill(W().perTurnSeconds, { n: trim(n / 1e6) })
  if (n >= 1e3) return fill(W().perTurnMillis, { n: trim(n / 1e3) })
  return fill(W().perTurnMicros, { n: Math.round(n) })
}

/** Milliseconds since an ISO timestamp, or null when it is absent or unparseable. */
function at(iso: string | null | undefined): number | null {
  if (!iso) return null
  const t = new Date(iso).getTime()
  return Number.isNaN(t) ? null : t
}

export function date(iso: string | null | undefined): string {
  const t = at(iso)
  if (t === null) return DASH
  return new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })
}

export function longDate(iso: string | null | undefined): string {
  const t = at(iso)
  if (t === null) return DASH
  return new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })
}

/** The day and month alone, for a row whose year is plain from where it sits. */
export function shortDate(iso: string | null | undefined): string {
  const t = at(iso)
  if (t === null) return DASH
  return new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })
}

export function dateTime(iso: string | null | undefined): string {
  const t = at(iso)
  if (t === null) return DASH
  return `${date(iso)}, ${clock(iso)}`
}

/** "2m ago". Read from the client's clock against a server timestamp, so it is
 *  approximate by construction and never claims a precision it lacks. */
export function ago(iso: string | null | undefined): string {
  const t = at(iso)
  if (t === null) return DASH
  const s = Math.max(0, Math.round((Date.now() - t) / 1000))
  if (s < 10) return W().justNow
  if (s < 60) return fill(W().secondsAgo, { n: s })
  const m = Math.round(s / 60)
  if (m < 60) return fill(W().minutesAgo, { n: m })
  const h = Math.round(m / 60)
  if (h < 24) return fill(W().hoursAgo, { n: h })
  const d = Math.round(h / 24)
  return d < 30 ? fill(W().daysAgo, { n: d }) : date(iso)
}

/** "in 14 min": the time to an instant ahead, the countdown's words. Rounded UP, so "in 1 min" is
 *  never shown with a minute already gone, and "now" once it has passed. */
export function until(iso: string | null | undefined): string {
  const t = at(iso)
  if (t === null) return DASH
  const s = Math.ceil((t - Date.now()) / 1000)
  if (s <= 0) return W().now
  if (s < 60) return fill(W().inSeconds, { n: s })
  const m = Math.ceil(s / 60)
  if (m < 60) return fill(W().inMinutes, { n: m })
  const h = Math.floor(m / 60)
  if (h < 48) return fill(W().inHours, { h, m: m % 60 })
  return fill(W().inDays, { n: Math.floor(h / 24) })
}

export function duration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return DASH
  const s = Math.max(0, Math.round(seconds))
  const D = W().duration
  if (s < 60) return fill(D.seconds, { s })
  const m = Math.floor(s / 60)
  if (m < 60) return fill(D.minutes, { m, s: s % 60 })
  const h = Math.floor(m / 60)
  if (h < 24) return fill(D.hours, { h, m: m % 60 })
  return fill(D.days, { d: Math.floor(h / 24), h: h % 24 })
}

export function ms(v: number | null | undefined): string {
  if (v === null || v === undefined) return DASH
  const M = W().millis
  return v >= 1000 ? fill(M.seconds, { n: (v / 1000).toFixed(1) }) : fill(M.millis, { n: Math.round(v) })
}

/** Whole days until a deadline, floored — "13 days left" must not round up to a
 *  day the reader does not have. */
export function daysUntil(iso: string | null | undefined): number | null {
  const t = at(iso)
  return t === null ? null : Math.floor((t - Date.now()) / 86_400_000)
}

/** Two letters for the avatar, from whatever the person is actually called. */
export function initials(name: string | null | undefined, handle: string): string {
  const source = (name ?? '').trim() || handle
  const parts = source.split(/[\s._-]+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toLowerCase()
  return source.slice(0, 2).toLowerCase()
}

/** "1st", "2nd", "第 3": the language's ordinal forms, picked by its ordinal rules. */
export function ordinal(n: number): string {
  return count(W().ordinal, n, {}, 'ordinal')
}

/** An input for <input type="date">, from an ISO timestamp. */
export function dateInput(iso: string | null | undefined): string {
  const t = at(iso)
  return t === null ? '' : new Date(t).toISOString().slice(0, 10)
}

/** A date the admin typed, as the timestamptz Soma stores. Midnight UTC: the
 *  season boundary is a policy instant, not a local one. */
export function dateToIso(value: string): string {
  return value ? new Date(`${value}T00:00:00Z`).toISOString() : ''
}

/** The time of day, 24-hour, for a row whose day is already said by its group. */
export function clock(iso: string | null | undefined): string {
  const t = at(iso)
  if (t === null) return DASH
  return new Date(t).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
}

/** A list's group heading: "Today · 17 Sep", "Yesterday · 16 Sep", else the date. */
export function dayLabel(iso: string | null | undefined): string {
  const t = at(iso)
  if (t === null) return DASH
  const day = (when: number) => new Date(when).toDateString()
  const short = shortDate(iso)
  if (day(t) === day(Date.now())) return fill(W().today, { date: short })
  if (day(t) === day(Date.now() - 86_400_000)) return fill(W().yesterday, { date: short })
  return date(iso)
}

/** The first words of a text with its marks taken out, for a card's two lines. Components/Prose.tsx
 *  draws the whole text. The cut is the language's: a Chinese character says more than a letter. */
export function excerpt(text: string, max: number = LANGUAGES[locale()].excerpt): string {
  const s = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*`>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return s.length > max ? `${s.slice(0, max - 1)}…` : s
}
