'use client'
/**
 * Discover screen. Users go through a stack of profile cards and drag or tap buttons to like,
 * pass or super-like. Filters are saved to the backend, and free users see a paywall once their daily swipes run out.
 * A socket keeps the deck fresh: new profiles slide in, matches made on the server open the match popup,
 * and blocked users disappear.
 */

import { AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Sparkles,
  X,
  Heart,
  Zap,
  MapPin,
  RotateCcw,
} from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getDiscover, getMatches, saveFilters, swipe, type DiscoverFilters } from '@/lib/mock-api'
import { ApiError } from '@/lib/api'
import { PaywallSheet } from '@/components/paywall-sheet'
import { getSocket } from '@/lib/socket'
import { Avatar } from '@/components/avatar'
import { playMatchSound, playSwipeSound } from '@/lib/sounds'

// One profile card in the deck, as returned by the discover API.
type DiscoverItem = {
  userId: string
  name: string
  gender?: string | null
  occupation?: string | null
  bio?: string | null
  age: number | null
  city: string
  photos?: string[]
  score: number
  topReasons: string[]
  lifestyleChips: { label: string; same: boolean }[]
  budgetMin: number
  budgetMax: number
  matchId?: string
}
// The three ways to swipe a card.
type SwipeAction = 'like' | 'pass' | 'super'

// Background colors for the card photo area, picked by position in the deck.
const colors = ['#ffd4c8', '#d8f1ff', '#e5d4ff', '#c8ff3d', '#f8d765']

/**
 * Full-screen "It's a match!" popup with both avatars,
 * a link to start chatting, and a button to keep swiping.
 */
function MatchOverlay({ match, onClose }: { match: DiscoverItem; onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[70] grid place-items-center bg-[#ff4d2e] p-5"
    >
      <div className="relative w-full max-w-xl overflow-hidden border-2 border-[#111] bg-[#f4efe6] p-7 text-center shadow-[10px_10px_0_#111] md:p-12">
        {/* Dotted background pattern */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            backgroundImage: 'radial-gradient(#111 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
        <Sparkles className="absolute left-7 top-7" />
        <Sparkles className="absolute right-8 top-16 text-[#ff4d2e]" />
        <p className="relative font-mono text-[10px] font-bold uppercase tracking-[.2em]">
          Good chemistry, great timing
        </p>
        {/* Their avatar and "You", sliding in from each side */}
        <div className="relative my-8 flex items-center justify-center gap-[-8px]">
          <motion.div
            initial={{ x: -80, rotate: -12 }}
            animate={{ x: 0, rotate: -7 }}
            className="grid h-28 w-28 place-items-center overflow-hidden border-2 border-[#111] bg-white text-4xl shadow-[5px_5px_0_#111]"
            style={{ background: colors[0] }}
          >
            <Avatar
              src={match.photos?.[0]}
              seed={match.userId}
              gender={match.gender}
              name={match.name}
              className="size-full"
            />
          </motion.div>
          <motion.div
            initial={{ x: 80, rotate: 12 }}
            animate={{ x: 0, rotate: 7 }}
            className="-ml-5 grid h-28 w-28 place-items-center border-2 border-[#111] bg-[#c8ff3d] text-2xl font-bold shadow-[5px_5px_0_#111]"
          >
            You
          </motion.div>
        </div>
        <h2 className="relative font-display text-6xl font-extrabold leading-none tracking-[-.08em] md:text-8xl">
          It&apos;s a match!
        </h2>
        <p className="relative mx-auto mt-5 max-w-sm text-sm leading-6 text-[#111]/70">
          You and {match.name} both said yes. Start with a hello or keep exploring the neighborhood.
        </p>
        {/* Actions: open the chat or keep swiping */}
        <div className="relative mt-8 grid gap-3 sm:grid-cols-2">
          <Link
            href={match.matchId ? `/matches/${match.matchId}` : '/matches'}
            className="border-2 border-[#111] bg-[#c8ff3d] px-5 py-4 font-mono text-[11px] font-bold uppercase shadow-[4px_4px_0_#111] transition hover:translate-x-1 hover:translate-y-1 hover:shadow-none"
          >
            Say hi
          </Link>
          <button
            onClick={onClose}
            className="border-2 border-[#111] bg-white px-5 py-4 font-mono text-[11px] font-bold uppercase shadow-[4px_4px_0_#111] transition hover:translate-x-1 hover:translate-y-1 hover:shadow-none"
          >
            Keep swiping
          </button>
        </div>
      </div>
    </motion.div>
  )
}

// Filter choices for city. 'ALL' means any city.
const CITY_OPTIONS = ['ALL', 'Gurugram', 'Bangalore', 'Pune', 'Delhi', 'Mumbai']
// Filter choices for budget, as [value sent to the API, label shown to the user].
const BUDGET_OPTIONS: [NonNullable<DiscoverFilters['budget']>, string][] = [
  ['ANY', 'Any budget'],
  ['10-20', '₹10k to ₹20k'],
  ['20-35', '₹20k to ₹35k'],
  ['35+', '₹35k+'],
]
// Filter choices for deal-breakers, as [value sent to the API, label shown to the user].
const DEAL_OPTIONS: [NonNullable<DiscoverFilters['dealBreaker']>, string][] = [
  ['NONE', 'No deal-breaker'],
  ['NO_SMOKING', 'No smoking'],
  ['NO_PETS', 'No pets'],
  ['NO_PARTIES', 'No parties'],
]

/** Side drawer with the discover filters. The choices are saved to the backend (profile.filters), and the deck reloads with them applied. */
function FilterDrawer({
  initial,
  myCity,
  onClose,
  onApply,
}: {
  initial: DiscoverFilters
  myCity?: string
  onClose: () => void
  onApply: (filters: DiscoverFilters) => Promise<void>
}) {
  const [city, setCity] = useState(initial.city ?? myCity ?? 'ALL')
  const [budget, setBudget] = useState(initial.budget ?? 'ANY')
  const [deal, setDeal] = useState(initial.dealBreaker ?? 'NONE')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  // Shared button style for each choice. The active one gets the lime background.
  const option = (active: boolean) =>
    `rounded-xl border-2 border-[#111] px-4 py-3 text-left text-sm font-semibold transition ${active ? 'bg-[#c8ff3d] shadow-[3px_3px_0_#111]' : 'bg-white hover:-translate-y-0.5'}`
  // Save the filters through the parent, then close.
  // If saving fails, keep the drawer open and show the error.
  async function apply() {
    setSaving(true)
    setError('')
    try {
      await onApply({ city, budget, dealBreaker: deal })
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save filters')
    } finally {
      setSaving(false)
    }
  }
  return (
    <>
      {/* Dark backdrop. Clicking it closes the drawer */}
      <motion.div
        className="fixed inset-0 z-[64] bg-[#111]/40"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.aside
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 330, damping: 30 }}
        className="fixed inset-y-0 right-0 z-[65] flex w-full max-w-sm flex-col border-l-2 border-[#111] bg-[#f4efe6] shadow-[-8px_0_0_#111]"
      >
        {/* Title and close button */}
        <div className="flex items-center justify-between p-6 pb-4">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[#ff4d2e]">
              Dial it in
            </p>
            <h2 className="font-display text-4xl font-extrabold tracking-[-.07em]">Filters</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close filters"
            className="grid h-10 w-10 place-items-center rounded-full border-2 border-[#111] bg-white"
          >
            <X size={18} />
          </button>
        </div>
        {/* Filter groups: city, budget and deal-breaker */}
        <div className="flex-1 space-y-7 overflow-y-auto px-6 pb-6">
          <fieldset>
            <legend className="font-mono text-[10px] font-bold uppercase tracking-[.14em]">City</legend>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {CITY_OPTIONS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={city === value}
                  onClick={() => setCity(value)}
                  className={option(city === value)}
                >
                  {value === 'ALL' ? 'All cities' : value}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="font-mono text-[10px] font-bold uppercase tracking-[.14em]">Budget</legend>
            <div className="mt-3 grid gap-2">
              {BUDGET_OPTIONS.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={budget === value}
                  onClick={() => setBudget(value)}
                  className={option(budget === value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="font-mono text-[10px] font-bold uppercase tracking-[.14em]">
              Deal-breaker
            </legend>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {DEAL_OPTIONS.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={deal === value}
                  onClick={() => setDeal(value)}
                  className={option(deal === value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
        {/* Error message and apply button */}
        <div className="border-t-2 border-[#111] p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          {error && (
            <p role="alert" className="mb-3 text-sm text-[#d92d20]">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={() => void apply()}
            disabled={saving}
            className="w-full rounded-full border-2 border-[#111] bg-[#ff4d2e] px-5 py-4 font-mono text-[11px] font-bold uppercase text-white shadow-[4px_4px_0_#111] disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Apply filters'}
          </button>
        </div>
      </motion.aside>
    </>
  )
}

/**
 * The discover screen. It owns the card deck, the filters, the swipe allowance and all overlays.
 */
export default function DiscoverFlow() {
  const [cards, setCards] = useState<DiscoverItem[]>([])
  const [cursor, setCursor] = useState<string | undefined>()
  const [expanded, setExpanded] = useState<string | null>(null)
  const [filterOpen, setFilterOpen] = useState(false)
  const [match, setMatch] = useState<DiscoverItem | null>(null)
  const [toast, setToast] = useState('')
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState<DiscoverFilters>({})
  const [myCity, setMyCity] = useState<string | undefined>()
  const [swipesLeft, setSwipesLeft] = useState<number | null>(null)
  const [dailyLimit, setDailyLimit] = useState(10)
  const [paywall, setPaywall] = useState<{ resetsAt?: string } | null>(null)
  const [resetsAt, setResetsAt] = useState<string | undefined>()
  // Drag position of the top card. As it moves, the card tilts
  // and the LIKE or PASS stamp fades in.
  const dragX = useMotionValue(0)
  const rotate = useTransform(dragX, [-220, 220], [-15, 15])
  const likeOpacity = useTransform(dragX, [0, 120], [0, 1])
  const passOpacity = useTransform(dragX, [-120, 0], [1, 0])
  // Cards with a swipe request in flight, so a double tap cannot send two swipes.
  const pending = useRef(new Set<string>())
  const seen = useRef(new Set<string>()) // people already swiped this session, so we never add them back
  const shownMatches = useRef(new Set<string>()) // stops a second popup when both the HTTP reply and the socket report the same match

  // Fetch a page of cards. With a cursor we add to the end of the deck, without one we replace it.
  // The reply also carries the saved filters, the user's city and the swipe allowance.
  const load = useCallback(async (next?: string) => {
    const result = await getDiscover(next)
    setCards((current) => (next ? [...current, ...result.items] : result.items))
    setCursor(result.nextCursor)
    if ('filters' in result && result.filters) setFilters(result.filters)
    if ('myCity' in result && result.myCity) setMyCity(result.myCity)
    if ('swipesLeft' in result) setSwipesLeft(result.swipesLeft ?? null)
    if ('dailyLimit' in result && result.dailyLimit) setDailyLimit(result.dailyLimit)
    if ('resetsAt' in result) setResetsAt(result.resetsAt ?? undefined)
    setLoading(false)
  }, [])

  // Load the first page when the screen opens.
  useEffect(() => {
    void load()
  }, [load])

  // Realtime updates. New profiles slide into the deck, matches made on the server (including the demo buddy)
  // open the match popup, and blocked users disappear.
  useEffect(() => {
    const socket = getSocket()
    let refreshTimer: number | undefined
    // Someone's profile changed, so look for new people to add to the deck.
    const onRefresh = () => {
      // Onboarding autosaves often, so we wait for a quiet moment and fetch once per burst.
      window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(async () => {
        const fresh = await getDiscover().catch(() => null)
        if (!fresh) return
        setCards((current) => {
          const have = new Set(current.map((card) => card.userId))
          const added = fresh.items.filter((card) => !have.has(card.userId) && !seen.current.has(card.userId))
          // Keep the card the user is looking at on top. New people go right behind it.
          return current.length ? [current[0], ...added, ...current.slice(1)] : added
        })
      }, 1200)
    }
    // A match was made on the server. Wait a moment, look it up in the matches list,
    // and show the popup unless we already showed it for this match.
    const onMatch = ({ matchId }: { matchId: string }) => {
      window.setTimeout(async () => {
        if (shownMatches.current.has(matchId)) return
        const found = (await getMatches().catch(() => [])).find((item) => item.matchId === matchId)
        if (!found || shownMatches.current.has(matchId)) return
        shownMatches.current.add(matchId)
        playMatchSound()
        setMatch({
          userId: found.otherUser.id,
          name: found.otherUser.name,
          gender: found.otherUser.gender,
          age: found.otherUser.age,
          city: found.otherUser.city,
          photos: found.otherUser.avatar ? [found.otherUser.avatar] : [],
          score: found.score,
          topReasons: [],
          lifestyleChips: [],
          budgetMin: 0,
          budgetMax: 0,
          matchId,
        })
      }, 700)
    }
    // Remove anyone involved in a block from the deck.
    const onBlocked = ({ blockerId, blockedId }: { blockerId: string; blockedId: string }) => {
      setCards((current) => current.filter((card) => card.userId !== blockerId && card.userId !== blockedId))
    }
    socket.on('discover:refresh', onRefresh)
    socket.on('match', onMatch)
    socket.on('blocked', onBlocked)
    return () => {
      window.clearTimeout(refreshTimer)
      socket.off('discover:refresh', onRefresh)
      socket.off('match', onMatch)
      socket.off('blocked', onBlocked)
    }
  }, [])
  // Fetch the next page when the deck runs low, so the stack never looks empty while more people exist.
  useEffect(() => {
    if (cards.length <= 5 && cursor) void load(cursor)
  }, [cards.length, cursor, load])
  // Hide the toast after a few seconds.
  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(''), 2800)
    return () => window.clearTimeout(id)
  }, [toast])

  // The card on top of the stack.
  const active = cards[0]
  // Swipe the top card. We remove it right away so the screen feels quick, then tell the server.
  // If the request fails, the card goes back on top. With no swipes left, we show the paywall instead.
  const sendSwipe = async (action: SwipeAction) => {
    if (!active || pending.current.has(active.userId)) return
    if (swipesLeft === 0) {
      setPaywall({ resetsAt })
      return
    }
    pending.current.add(active.userId)
    seen.current.add(active.userId)
    const removed = active
    setCards((current) => current.slice(1))
    setExpanded(null)
    try {
      const result = await swipe(removed.userId, action)
      if ('swipesLeft' in result) setSwipesLeft(result.swipesLeft ?? null)
      playSwipeSound(action !== 'pass')
      if (result.matched && action !== 'pass') {
        if (result.matchId) shownMatches.current.add(result.matchId)
        playMatchSound()
        setMatch({ ...removed, matchId: result.matchId })
      }
    } catch (cause) {
      setCards((current) => [removed, ...current])
      seen.current.delete(removed.userId)
      // The free daily limit is reached. Show the upgrade sheet instead of a vague error.
      if (cause instanceof ApiError && cause.code === 'SWIPE_LIMIT') {
        setSwipesLeft(0)
        setPaywall({ resetsAt: cause.details?.resetsAt ?? resetsAt })
        return
      }
      setToast('That didn’t stick. We put them back.')
    } finally {
      pending.current.delete(active.userId)
    }
  }

  // Arrow keys work too: left to pass, right to like. This effect runs after every render,
  // so the handler always sees the current top card.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') void sendSwipe('pass')
      if (event.key === 'ArrowRight') void sendSwipe('like')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Only the top three cards are drawn, which keeps the stack light.
  const avatars = useMemo(() => cards.slice(0, 3), [cards])
  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 pb-28 pt-4 sm:px-5 md:px-8 md:pb-16 md:pt-14">
      {/* Header: title, swipes left and filter button */}
      <header className="mb-4 flex items-end justify-between gap-4 md:mb-8">
        <div>
          <p className="hidden font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#ff4d2e] md:block">
            The good kind of complicated
          </p>
          <h1 className="font-display text-[2.4rem] font-extrabold leading-[.88] tracking-[-.08em] md:mt-2 md:text-7xl">
            Find your
            <br />
            <span className="italic text-[#ff4d2e]">flat person.</span>
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {/* Swipes left counter. Tapping it at zero opens the paywall */}
          {swipesLeft !== null && (
            <button
              type="button"
              onClick={() => swipesLeft === 0 && setPaywall({ resetsAt })}
              aria-live="polite"
              className={`rounded-full border-2 border-[#111] px-3 py-2 font-mono text-[10px] font-bold uppercase shadow-[2px_2px_0_#111] ${swipesLeft === 0 ? 'bg-[#ff4d2e] text-white' : 'bg-white'}`}
            >
              {swipesLeft}/{dailyLimit} <span className="hidden sm:inline">swipes left</span>
              <span className="sm:hidden">left</span>
            </button>
          )}
          <button
            onClick={() => setFilterOpen(true)}
            className="relative grid h-12 w-12 place-items-center border-2 border-[#111] bg-[#c8ff3d] shadow-[4px_4px_0_#111] transition hover:translate-x-1 hover:translate-y-1 hover:shadow-none"
            aria-label="Open filters"
          >
            <SlidersHorizontal size={20} />
            {/* Small dot when any filter is on */}
            {(filters.budget && filters.budget !== 'ANY') ||
            (filters.dealBreaker && filters.dealBreaker !== 'NONE') ||
            filters.city ? (
              <span
                aria-hidden="true"
                className="absolute -right-1.5 -top-1.5 size-3.5 rounded-full border-2 border-[#111] bg-[#ff4d2e]"
              />
            ) : null}
          </button>
        </div>
      </header>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        {/* Card stack */}
        <section>
          <div className="relative mx-auto min-h-[clamp(340px,calc(100dvh-420px),560px)] max-w-[560px]">
            {/* Loading state */}
            {loading && (
              <div className="grid h-[clamp(340px,calc(100dvh-420px),560px)] place-items-center border-2 border-[#111] bg-white font-mono text-xs uppercase tracking-[.16em]">
                Finding your people...
              </div>
            )}
            {/* Empty state when there is nobody left to show */}
            {!loading && !active && (
              <div className="grid h-[clamp(340px,calc(100dvh-420px),560px)] place-items-center border-2 border-[#111] bg-[#c8ff3d] p-8 text-center shadow-[8px_8px_0_#111]">
                <div>
                  <RotateCcw className="mx-auto mb-5" size={32} />
                  <h2 className="font-display text-5xl font-extrabold tracking-[-.08em]">
                    You&apos;ve seen everyone nearby
                  </h2>
                  <p className="mt-4 text-sm text-[#111]/70">
                    Try widening your city or budget filters to find a new flatmate orbit.
                  </p>
                  <button
                    onClick={() => setFilterOpen(true)}
                    className="mt-7 border-2 border-[#111] bg-white px-5 py-3 font-mono text-[10px] font-bold uppercase shadow-[3px_3px_0_#111]"
                  >
                    Widen filters
                  </button>
                </div>
              </div>
            )}
            {/* The top three cards. The list is reversed so the first card is drawn last and sits on top */}
            {!loading && active && (
              <>
                {avatars
                  .slice()
                  .reverse()
                  .map((card, index) => {
                    const isTop = index === avatars.length - 1
                    return (
                      <motion.article
                        key={card.userId}
                        className="discover-card absolute inset-x-0 top-0 mx-auto h-[clamp(340px,calc(100dvh-420px),560px)] max-w-[560px] border-2 border-[#111] bg-white p-5 shadow-[8px_8px_0_#111]"
                        style={{
                          zIndex: index + 1,
                          scale: isTop ? 1 : 0.96 - (avatars.length - 1 - index) * 0.035,
                          y: isTop ? 0 : (avatars.length - 1 - index) * 14,
                          opacity: isTop ? 1 : 0.7,
                          rotate: isTop ? rotate : index % 2 ? -3 : 3,
                        }}
                        drag={isTop ? 'x' : false}
                        dragConstraints={{ left: 0, right: 0 }}
                        dragElastic={0.95}
                        onDragEnd={(_, info) => {
                          if (info.offset.x > 120) void sendSwipe('like')
                          else if (info.offset.x < -120) void sendSwipe('pass')
                        }}
                        onClick={() => isTop && setExpanded(expanded === card.userId ? null : card.userId)}
                      >
                        {/* Photo area with score badge and LIKE / PASS stamps */}
                        <div
                          className="relative h-[46%] min-h-36 overflow-hidden border-2 border-[#111] md:h-64"
                          style={{ background: colors[index % colors.length] }}
                        >
                          <div
                            aria-hidden="true"
                            className="absolute left-1/2 top-1/2 size-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/45"
                          />
                          {card.photos?.[0] ? (
                            <Avatar
                              src={card.photos[0]}
                              seed={card.userId}
                              gender={card.gender}
                              name={card.name}
                              className="absolute inset-0 size-full"
                            />
                          ) : (
                            <Avatar
                              seed={card.userId}
                              gender={card.gender}
                              name={card.name}
                              className="absolute bottom-0 left-1/2 h-[92%] w-auto -translate-x-1/2 !object-contain object-bottom"
                            />
                          )}
                          <div className="absolute right-4 top-4 grid h-14 w-14 place-items-center rounded-full border-2 border-[#111] bg-[#c8ff3d] font-display text-lg font-extrabold shadow-[3px_3px_0_#111]">
                            {card.score}%
                          </div>
                          <motion.div
                            style={{ opacity: isTop ? likeOpacity : 0 }}
                            className="absolute right-6 top-8 rotate-[-12deg] border-4 border-[#3c7a19] px-3 py-2 font-mono text-2xl font-bold text-[#3c7a19]"
                          >
                            LIKE
                          </motion.div>
                          <motion.div
                            style={{ opacity: isTop ? passOpacity : 0 }}
                            className="absolute left-6 top-8 rotate-[-12deg] border-4 border-[#ff4d2e] px-3 py-2 font-mono text-2xl font-bold text-[#ff4d2e]"
                          >
                            PASS
                          </motion.div>
                        </div>
                        {/* Name, city, bio, lifestyle chips and budget */}
                        <div className="mt-4 flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <h3 className="font-display text-3xl md:text-4xl font-extrabold tracking-[-.07em]">
                              {card.name}
                              {card.age ? `, ${card.age}` : ''}
                            </h3>
                            <p className="mt-1 flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[.12em] text-[#111]/60">
                              <MapPin size={13} />
                              {card.city}
                              {card.occupation ? ` · ${card.occupation}` : ''}
                            </p>
                            {card.bio && (
                              <p className="mt-2 line-clamp-2 text-sm leading-snug text-[#111]/75">
                                {card.bio}
                              </p>
                            )}
                            <div className="mt-4 flex flex-wrap gap-2">
                              {card.lifestyleChips.map((chip) => (
                                <span
                                  key={chip.label}
                                  className={`border border-[#111] px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-wider ${chip.same ? 'bg-[#dfff9e]' : 'bg-[#ffd4c8]'}`}
                                >
                                  {chip.label}
                                </span>
                              ))}
                            </div>
                          </div>
                          <div className="hidden sm:block">
                            <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#111]/50">
                              Budget
                            </p>
                            <p className="mt-1 font-display text-2xl font-bold">
                              ₹{Math.round(card.budgetMin / 1000)}k to ₹{Math.round(card.budgetMax / 1000)}k
                            </p>
                          </div>
                        </div>
                        {/* Top reasons, shown when the card is tapped */}
                        {expanded === card.userId && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            className="mt-5 border-t-2 border-[#111] pt-4"
                          >
                            <div className="grid gap-2">
                              {card.topReasons.map((reason) => (
                                <p
                                  key={reason}
                                  className="border border-[#111]/15 bg-white/70 px-3 py-2 font-mono text-[10px] font-bold uppercase"
                                >
                                  {reason}
                                </p>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </motion.article>
                    )
                  })}
              </>
            )}
          </div>
          {/* Pass, super-like and like buttons */}
          <div className="mx-auto mt-4 flex max-w-[560px] items-center justify-center gap-3 md:mt-7">
            <button
              onClick={() => void sendSwipe('pass')}
              className="grid h-14 w-14 place-items-center rounded-full border-2 border-[#111] bg-white shadow-[3px_3px_0_#111] transition hover:-translate-y-1"
              aria-label="Pass"
            >
              <X />
            </button>
            <button
              onClick={() => void sendSwipe('super')}
              className="grid h-14 w-14 place-items-center rounded-full border-2 border-[#111] bg-[#f8d765] shadow-[3px_3px_0_#111] transition hover:-translate-y-1"
              aria-label="Super-like"
            >
              <Zap />
            </button>
            <button
              onClick={() => void sendSwipe('like')}
              className="grid h-14 w-14 place-items-center rounded-full border-2 border-[#111] bg-[#c8ff3d] shadow-[3px_3px_0_#111] transition hover:-translate-y-1"
              aria-label="Like"
            >
              <Heart fill="currentColor" />
            </button>
          </div>
          {/* Keyboard and tap hints */}
          <p className="mt-4 text-center font-mono text-[9px] font-bold uppercase tracking-[.15em] text-[#111]/45">
            <ArrowLeft size={12} className="mr-1 inline" /> pass <span className="mx-2">•</span> like{' '}
            <ArrowRight size={12} className="ml-1 inline" />{' '}
            <span className="ml-2">tap a card to expand</span>
          </p>
        </section>
        {/* Side panel: profile status, how it works, and a link to edit the profile */}
        <aside className="space-y-5">
          <div className="border-2 border-[#111] bg-[#c8ff3d] p-5 shadow-[5px_5px_0_#111]">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em]">
                  Your match profile
                </p>
                <p className="mt-3 font-display text-4xl font-extrabold tracking-[-.08em]">Looking good.</p>
              </div>
              <Sparkles size={23} />
            </div>
            <p className="mt-4 text-sm leading-5">
              Your profile is dialled in. Keep your deal-breakers honest and the good matches get easier.
            </p>
          </div>
          <div className="border-2 border-[#111] bg-white p-5 shadow-[5px_5px_0_#111]">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[#ff4d2e]">
              How this works
            </p>
            <ol className="mt-5 space-y-4">
              {[
                'We show the best fit first',
                'Like, pass, or super-like',
                'Chat only after a mutual yes',
              ].map((text, i) => (
                <li key={text} className="flex gap-3 text-sm font-semibold">
                  <span className="grid h-6 w-6 shrink-0 place-items-center border-2 border-[#111] bg-[#f4efe6] font-mono text-[10px]">
                    0{i + 1}
                  </span>
                  {text}
                </li>
              ))}
            </ol>
          </div>
          <Link
            href="/onboarding"
            className="flex items-center justify-between border-2 border-[#111] bg-[#ff4d2e] px-5 py-4 font-mono text-[10px] font-bold uppercase text-white shadow-[5px_5px_0_#111] transition hover:translate-x-1 hover:translate-y-1 hover:shadow-none"
          >
            Tune your profile <ChevronDown size={16} />
          </Link>
        </aside>
      </div>
      {/* Overlays: filter drawer and match popup */}
      <AnimatePresence>
        {filterOpen && (
          <FilterDrawer
            initial={filters}
            myCity={myCity}
            onClose={() => setFilterOpen(false)}
            onApply={async (next) => {
              await saveFilters(next)
              setFilters(next)
              setLoading(true)
              seen.current.clear()
              await load()
            }}
          />
        )}
        {match && <MatchOverlay match={match} onClose={() => setMatch(null)} />}
      </AnimatePresence>
      {/* Paywall sheet, opened when the daily swipes run out */}
      <PaywallSheet
        open={!!paywall}
        resetsAt={paywall?.resetsAt}
        onClose={() => setPaywall(null)}
        onUpgraded={() => {
          setSwipesLeft(null)
          setToast('Unlimited swipes unlocked 🎉')
        }}
      />
      {/* Short toast message at the bottom */}
      {toast && (
        <motion.div
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="fixed bottom-24 left-1/2 z-[80] -translate-x-1/2 border-2 border-[#111] bg-white px-4 py-3 font-mono text-[10px] font-bold uppercase shadow-[4px_4px_0_#111]"
        >
          {toast}
        </motion.div>
      )}
    </main>
  )
}
