import { useEffect, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { explain } from './account'
import { supabase } from './supabase'
import type { Kind, TrendEntry } from './types'

/** One idea from "Bize özel öner"; ref is the id of a real upcoming event when it is one. */
export interface Idea {
  title: string
  kind: Kind
  meta: string
  note: string
  about: string
  ref: string
}

export interface IdeaSet {
  id: string
  list_id: string
  created_by: string | null
  created_at: string
  region: string | null
  wish: string | null
  ideas: Idea[]
}

/** How many rounds a list gets in 24 hours; the server enforces the same number. */
export const DAILY_IDEAS = 5

type State = { status: 'loading' | 'error' } | { status: 'ready'; sets: IdeaSet[] }

/** The list's latest idea rounds, kept live so the partner's new round shows up too. */
export function useIdeas(listId: string | null): [State, () => void] {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!supabase || !listId) return
    const sb = supabase
    let alive = true
    const load = async () => {
      const { data, error } = await sb
        .from('ideas')
        .select('*')
        .eq('list_id', listId)
        .eq('mode', 'ideas')
        .order('created_at', { ascending: false })
        .limit(10)
      if (!alive) return
      setState(error ? { status: 'error' } : { status: 'ready', sets: data as IdeaSet[] })
    }
    void load()
    const channel: RealtimeChannel = sb
      .channel(`ideas:${listId}:${attempt}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ideas', filter: `list_id=eq.${listId}` }, () => void load())
      .subscribe()
    return () => {
      alive = false
      void sb.removeChannel(channel)
    }
  }, [listId, attempt])

  return [state, () => setAttempt((n) => n + 1)]
}

/** Rounds started in the last 24 hours, for the "n left today" line. */
export function usedToday(sets: IdeaSet[], now = Date.now()): number {
  return sets.filter((s) => now - new Date(s.created_at).getTime() < 24 * 3600 * 1000).length
}

interface AskInput {
  region: string
  city: string
  wish: string
  events: TrendEntry[]
}

export function askIdeas(input: AskInput): Promise<IdeaSet> {
  return ask(input, 'ideas')
}

/** "Şaşırt beni": one unusual idea a day; a second press the same day returns that day's one. */
export function askSurprise(input: Omit<AskInput, 'wish'>): Promise<IdeaSet> {
  return ask({ ...input, wish: '' }, 'surprise')
}

async function ask(input: AskInput, mode: 'ideas' | 'surprise'): Promise<IdeaSet> {
  if (!supabase) throw new Error('Supabase ayarlanmadı.')
  const events = input.events.slice(0, 20).map((e) => ({ id: e.id, title: e.title, meta: e.meta, venue: e.venue, when: e.when }))
  const { data, error } = await supabase.functions.invoke('suggest', {
    body: { mode, region: input.region, city: input.city, wish: input.wish.trim().slice(0, 200), events },
  })
  if (error) {
    // A function that was never deployed answers 404.
    const status = (error as { context?: { status?: number } }).context?.status
    if (status === 404) throw new Error('Yapay zekâ önerileri henüz kurulmadı.')
    throw new Error(explain(error))
  }
  const body = data as { set?: IdeaSet; message?: string } | null
  if (!body?.set) throw new Error(body?.message ?? 'Öneriler alınamadı. Yeniden deneyin.')
  return body.set
}

/** Start of today in Istanbul, as an ISO time; the surprise allowance resets then. */
export function istanbulDayStart(now = Date.now()): string {
  const local = new Date(now + 3 * 3600 * 1000)
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - 3 * 3600 * 1000).toISOString()
}

type SurpriseState = { status: 'loading' | 'error' } | { status: 'ready'; today: IdeaSet | null }

/** Today's surprise for the list, if someone already asked; live, so the partner's shows up too. */
export function useTodaySurprise(listId: string | null): [SurpriseState, (set: IdeaSet) => void] {
  const [state, setState] = useState<SurpriseState>({ status: 'loading' })

  useEffect(() => {
    if (!supabase || !listId) return
    const sb = supabase
    let alive = true
    const load = async () => {
      const { data, error } = await sb
        .from('ideas')
        .select('*')
        .eq('list_id', listId)
        .eq('mode', 'surprise')
        .gte('created_at', istanbulDayStart())
        .order('created_at', { ascending: false })
        .limit(1)
      if (!alive) return
      setState(error ? { status: 'error' } : { status: 'ready', today: (data?.[0] as IdeaSet | undefined) ?? null })
    }
    void load()
    const channel: RealtimeChannel = sb
      .channel(`surprise:${listId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ideas', filter: `list_id=eq.${listId}` }, () => void load())
      .subscribe()
    return () => {
      alive = false
      void sb.removeChannel(channel)
    }
  }, [listId])

  return [state, (set) => setState({ status: 'ready', today: set })]
}
