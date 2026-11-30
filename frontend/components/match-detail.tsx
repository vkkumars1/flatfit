'use client'
/**
 * Match detail screen for one match. It has three tabs: Chat (live messages, typing and read receipts),
 * Compatibility (score ring and breakdown) and Agreement (house rules both people accept).
 * The header has a Block button, and if either person blocks, the chat closes on both phones.
 */

import { Avatar } from '@/components/avatar'
import { FlatmateCelebration } from '@/components/flatmate-celebration'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Ban, Check, ChevronDown, Info, Send, ShieldCheck, Sparkles, Video, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import {
  acceptAgreement,
  blockUser,
  getAgreement,
  getCompatibility,
  getMatches,
  getMessages,
  saveAgreement,
  sendMessage,
  type AgreementRecord,
} from '@/lib/mock-api'
import { getSocket } from '@/lib/socket'
import { useAuthStore } from '@/store/auth'
import { chatSchema } from '@/lib/schemas'

// A match as returned by the matches API.
type Match = {
  matchId: string
  otherUser: {
    id: string
    name: string
    gender?: string | null
    age: number
    city: string
    occupation: string
    avatar: string
  }
  score: number
  lastMessage: string
  unreadCount: number
}
// One chat message.
type Message = { id: string; senderId: string; text: string; createdAt: string }

// Quick starter questions shown above the message box. Tapping one fills the input.
const icebreakers = ['What time do you sleep?', 'Do you cook?', 'Weekend guests okay?']
// House rules the two people can agree on in the Agreement tab.
const rules = ['Guests', 'Quiet hours', 'Dishes', 'Bills', 'Cleaning', 'Smoking', 'Pets']

/**
 * Circle that fills up to the compatibility score, drawn with a conic gradient.
 */
function ScoreRing({ score }: { score: number }) {
  return (
    <div
      className="relative mx-auto flex size-44 items-center justify-center rounded-full"
      style={{ background: `conic-gradient(#ff4d2e ${score * 3.6}deg, #ded8ce 0deg)` }}
    >
      <div className="flex size-32 items-center justify-center rounded-full bg-[#f4efe6]">
        <div className="text-center">
          <span className="font-display text-5xl leading-none">{score}</span>
          <span className="font-mono text-xl">%</span>
          <p className="font-mono text-[9px] font-bold uppercase tracking-widest">compatible</p>
        </div>
      </div>
    </div>
  )
}

/**
 * Chat tab. Loads past messages, then listens on the socket for new messages,
 * typing and read receipts.
 */
function ChatTab({ matchId, name }: { matchId: string; name: string }) {
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [typing, setTyping] = useState(false)
  const [read, setRead] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const currentUserId = useAuthStore((state) => state.user?.id)

  // Load the conversation and subscribe to live chat events.
  // The listeners are removed when the match changes or the tab closes.
  useEffect(() => {
    let active = true
    let typingTimeout: number | undefined
    const socket = getSocket()
    // A new message arrived. Add it only once, since our own sends can come back here too,
    // and let the sender know we read it.
    const onMessage = (message: Message & { matchId?: string }) => {
      if (message.matchId !== matchId) return
      setMessages((current) =>
        current.some((item) => item.id === message.id) ? current : [...current, message],
      )
      socket.emit('read', { matchId })
    }
    // The other person read our messages.
    const onRead = (event: { matchId: string }) => {
      if (event.matchId === matchId) setRead(true)
    }
    // The other person is typing. Hide the hint if nothing new comes for 1.8 seconds.
    const onTyping = (event: { matchId: string; userId: string }) => {
      if (event.matchId !== matchId || event.userId === currentUserId) return
      setTyping(true)
      window.clearTimeout(typingTimeout)
      typingTimeout = window.setTimeout(() => setTyping(false), 1800)
    }

    void getMessages(matchId)
      .then((items) => {
        if (active) setMessages(items as Message[])
        socket.emit('read', { matchId })
      })
      .catch(() => {
        if (active) setError('Could not load this conversation.')
      })
    socket.on('message', onMessage)
    socket.on('typing', onTyping)
    socket.on('read', onRead)
    return () => {
      active = false
      window.clearTimeout(typingTimeout)
      socket.off('message', onMessage)
      socket.off('typing', onTyping)
      socket.off('read', onRead)
    }
  }, [matchId, currentUserId])

  // Send a message after checking it with the chat schema.
  // We skip duplicates because the socket may deliver the same message.
  async function submit(value = text) {
    const parsed = chatSchema.safeParse(value)
    if (!parsed.success || sending) return
    setSending(true)
    setError('')
    try {
      const message = await sendMessage(matchId, parsed.data)
      setMessages((current) =>
        current.some((item) => item.id === message.id) ? current : [...current, message as Message],
      )
      setRead(false)
      setText('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Message could not be sent.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="flex min-h-[560px] flex-col border-2 border-[#111] bg-white">
        {/* Message list */}
        <div
          className="max-h-[65vh] min-h-[360px] flex-1 space-y-4 overflow-y-auto p-4 md:p-6"
          aria-live="polite"
        >
          {messages.map((message) => (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${message.senderId === currentUserId ? 'justify-end' : 'justify-start'}`}
            >
              <p
                className={`max-w-[80%] border-2 border-[#111] px-4 py-3 text-sm ${message.senderId === currentUserId ? 'bg-[#c8ff3d]' : 'bg-[#f4efe6]'}`}
              >
                {message.text}
              </p>
              {message.senderId === currentUserId && (
                <span
                  className="ml-2 self-end font-mono text-[9px] text-[#111]/50"
                  aria-label={read ? 'Read' : 'Sent'}
                >
                  {read ? 'Read' : 'Sent'}
                </span>
              )}
            </motion.div>
          ))}
          {/* Typing hint */}
          {typing && (
            <p className="font-mono text-xs text-[#111]/60" role="status">
              {name} is typing…
            </p>
          )}
        </div>
        {/* Composer: icebreakers, message input and send button */}
        <div className="border-t-2 border-[#111] p-4">
          <div className="mb-3 flex flex-wrap gap-2 pb-1">
            {icebreakers.map((icebreaker) => (
              <button
                type="button"
                key={icebreaker}
                onClick={() => setText(icebreaker)}
                className="shrink-0 border border-[#111] px-2 py-1 font-mono text-[9px] font-bold uppercase transition hover:bg-[#c8ff3d]"
              >
                {icebreaker}
              </button>
            ))}
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void submit()
            }}
            className="flex gap-2"
          >
            <input
              value={text}
              onChange={(event) => {
                setText(event.target.value)
                // Tell the other person we are typing.
                if (event.target.value.trim()) getSocket().emit('typing', { matchId })
              }}
              onKeyDown={(event) => {
                // Ignore Enter while an input method (for example a Hindi or Japanese keyboard)
                // is still composing text, so we don't send half a word.
                if (event.key === 'Enter' && (event.nativeEvent.isComposing || event.keyCode === 229))
                  event.preventDefault()
              }}
              aria-label="Message"
              className="min-w-0 flex-1 border-2 border-[#111] bg-[#f4efe6] px-3 py-3 text-sm outline-none transition focus:ring-2 focus:ring-[#ff4d2e]"
              placeholder={`Message ${name}`}
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              aria-label="Send message"
              className="grid size-12 shrink-0 place-items-center border-2 border-[#111] bg-[#ff4d2e] text-white shadow-[3px_3px_0_#111] transition hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send size={18} />
            </button>
          </form>
          {error && (
            <p className="mt-3 text-sm font-medium text-[#c53030]" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
      {/* Side card with meetup tips */}
      <MeetupCard />
    </div>
  )
}

/**
 * Side card that suggests safe next steps and can show some safety tips.
 */
function MeetupCard() {
  const [open, setOpen] = useState(false)
  return (
    <aside className="border-2 border-[#111] bg-[#c8ff3d] p-5 self-start">
      <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em]">Good next step</p>
      <h3 className="mt-2 font-display text-4xl leading-none">Meet IRL.</h3>
      <ol className="mt-5 space-y-3">
        {['Chat', 'Video call', 'Meet in a public place'].map((step, index) => (
          <li key={step} className="flex items-center gap-3 font-mono text-[10px] font-bold uppercase">
            <span className="grid size-7 place-items-center border-2 border-[#111] bg-white">
              {index + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
      <button
        onClick={() => setOpen(!open)}
        className="mt-5 flex items-center gap-2 font-mono text-[10px] font-bold uppercase underline"
      >
        Safety tips <Info size={14} />
      </button>
      {open && (
        <p className="mt-3 border-t-2 border-[#111] pt-3 text-xs leading-relaxed">
          Tell someone where you are going, meet during the day, and keep your own transport home.
        </p>
      )}
    </aside>
  )
}

/**
 * Compatibility tab. Shows the score ring, a bar for each part of the score,
 * and the reasons you match or should talk.
 */
function CompatibilityTab({ matchId }: { matchId: string }) {
  const [data, setData] = useState<any>(null)
  // Load the compatibility data for this match.
  useEffect(() => {
    getCompatibility(matchId).then(setData)
  }, [matchId])
  if (!data)
    return (
      <div className="border-2 border-[#111] bg-white p-12 text-center font-mono text-xs uppercase">
        Loading compatibility...
      </div>
    )
  // The breakdown can come as a list or as an object of label to score. Turn both into a list.
  const breakdown = Array.isArray(data.breakdown)
    ? data.breakdown
    : Object.entries(data.breakdown).map(([label, score]) => ({ label, score, weight: 25 }))
  // Scores can be 0 to 1 or 0 to 100. Show both as a whole percent.
  const percentage = (score: number) => Math.round(score <= 1 ? score * 100 : score)
  const good = data.reasons?.good ?? []
  const bad = data.reasons?.bad ?? []
  return (
    <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
      {/* Score ring */}
      <div className="border-2 border-[#111] bg-white p-8">
        <ScoreRing score={data.score} />
      </div>
      <div className="space-y-6">
        {/* Breakdown bars */}
        <div className="border-2 border-[#111] bg-white p-5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ff4d2e]">
            Breakdown
          </p>
          <div className="mt-5 space-y-4">
            {breakdown.map((item: any) => (
              <div key={item.label}>
                <div className="flex justify-between font-mono text-[10px] font-bold uppercase">
                  <span>{item.label}</span>
                  <span>{percentage(item.score)}%</span>
                </div>
                <div className="mt-2 h-3 border-2 border-[#111] bg-[#f4efe6]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${percentage(item.score)}%` }}
                    className="h-full bg-[#ff4d2e]"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
        {/* Why you match, and what is worth discussing */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="border-2 border-[#111] bg-[#c8ff3d] p-5">
            <h3 className="font-display text-3xl">Why you match</h3>
            <ul className="mt-4 space-y-2 font-mono text-[10px] font-bold uppercase">
              {good.length ? (
                good.map((reason: string) => <li key={reason}>+ {reason}</li>)
              ) : (
                <li>+ Your profiles have a shared starting point</li>
              )}
            </ul>
          </div>
          <div className="border-2 border-[#111] bg-[#ff8e7b] p-5">
            <h3 className="font-display text-3xl">Worth discussing</h3>
            <ul className="mt-4 space-y-2 font-mono text-[10px] font-bold uppercase">
              {bad.length ? (
                bad.map((reason: string) => <li key={reason}>- {reason}</li>)
              ) : (
                <li>- Keep talking through your house preferences</li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Agreement tab. The two people pick house rules and accept them.
 * When both have accepted, a celebration opens.
 */
function AgreementTab({
  matchId,
  otherUserId,
  them,
}: {
  matchId: string
  otherUserId: string
  them: Match['otherUser']
}) {
  const [selected, setSelected] = useState<string[]>([])
  const [agreement, setAgreement] = useState<AgreementRecord | null>(null)
  const [celebrate, setCelebrate] = useState(false)
  const me = useAuthStore((state) => state.user)
  const currentUserId = me?.id
  const [saveError, setSaveError] = useState('')
  // The backend stores the two people as A and B, sorted by user id. Work out which one we are.
  const isA = Boolean(currentUserId && currentUserId < otherUserId)
  const accepted = Boolean(agreement && (isA ? agreement.acceptedByA : agreement.acceptedByB))
  const otherAccepted = Boolean(agreement && (isA ? agreement.acceptedByB : agreement.acceptedByA))
  // Load the saved agreement and its rules.
  useEffect(() => {
    getAgreement(matchId).then((value) => {
      setAgreement(value)
      setSelected(Array.isArray(value?.rules) ? value.rules : [])
    })
  }, [matchId])
  // When the other person accepts on their phone, update live.
  // If that completes the agreement, show the celebration.
  useEffect(() => {
    const socket = getSocket()
    // Only handle updates for this match.
    const onAgreement = (value: AgreementRecord) => {
      if (value.matchId !== matchId) return
      setAgreement((previous) => {
        if (value.acceptedByA && value.acceptedByB && !(previous?.acceptedByA && previous?.acceptedByB))
          setCelebrate(true)
        return value
      })
    }
    socket.on('agreement', onAgreement)
    return () => {
      socket.off('agreement', onAgreement)
    }
  }, [matchId])
  // Turn a rule on or off.
  function toggle(rule: string) {
    setSelected((current) =>
      current.includes(rule) ? current.filter((item) => item !== rule) : [...current, rule],
    )
  }
  // "Save and accept": save the chosen rules, mark our side as accepted, then open the celebration.
  async function accept() {
    setSaveError('')
    try {
      const saved = await saveAgreement(matchId, selected)
      const updated = (await acceptAgreement(saved.id)) as AgreementRecord
      setAgreement(updated)
      setCelebrate(true)
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'Could not save the agreement.')
    }
  }
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
      <div className="border-2 border-[#111] bg-white p-5 md:p-8">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ff4d2e]">
              House rules
            </p>
            <h2 className="mt-2 font-display text-5xl">Make it easy.</h2>
          </div>
          <ShieldCheck size={28} />
        </div>
        {/* Rule list. Tap a rule to switch between agreed and discuss */}
        <div className="mt-8 space-y-2">
          {rules.map((rule) => (
            <button
              key={rule}
              onClick={() => toggle(rule)}
              className={`flex w-full items-center justify-between border-2 border-[#111] p-4 text-left transition ${selected.includes(rule) ? 'bg-[#c8ff3d]' : 'bg-[#f4efe6]'}`}
            >
              <span className="font-mono text-[10px] font-bold uppercase">{rule}</span>
              <span className="flex items-center gap-2 text-xs">
                {selected.includes(rule) ? 'Agreed' : 'Discuss'} <ChevronDown size={15} />
              </span>
            </button>
          ))}
        </div>
        {/* Save and accept button */}
        <button
          onClick={() => void accept()}
          className="mt-6 w-full border-2 border-[#111] bg-[#ff4d2e] py-4 font-mono text-[10px] font-black uppercase tracking-widest text-white shadow-[4px_4px_0_#111]"
        >
          Save and accept
        </button>
        {saveError && (
          <p role="alert" className="mt-3 text-sm text-[#d92d20]">
            {saveError}
          </p>
        )}
        {/* Celebration popup */}
        <FlatmateCelebration
          open={celebrate}
          onClose={() => setCelebrate(false)}
          me={{
            id: me?.id ?? 'me',
            name: me?.name ?? 'You',
            gender: (me as { gender?: string } | null)?.gender,
          }}
          them={{ id: them.id, name: them.name, gender: them.gender, avatar: them.avatar }}
          rules={agreement?.rules?.length ? agreement.rules : selected}
          bothAccepted={Boolean(agreement?.acceptedByA && agreement?.acceptedByB)}
        />
        <p className="mt-4 text-center font-mono text-[9px] uppercase tracking-wider text-[#6f6a62]">
          This is a friendly agreement, not a legal document.
        </p>
      </div>
      {/* Status: who has accepted so far */}
      <div className="self-start border-2 border-[#111] bg-[#c8ff3d] p-5">
        <p className="font-mono text-[10px] font-bold uppercase tracking-widest">Status</p>
        <div className="mt-5 space-y-4 font-mono text-[10px] font-bold uppercase">
          <p className="flex items-center justify-between">
            You{' '}
            {accepted ? (
              <Check className="text-[#2fa36b]" />
            ) : (
              <span className="text-[#6f6a62]">Waiting</span>
            )}
          </p>
          <p className="flex items-center justify-between">
            Them{' '}
            {otherAccepted ? (
              <Check className="text-[#2fa36b]" />
            ) : (
              <span className="text-[#6f6a62]">Waiting</span>
            )}
          </p>
        </div>
        {accepted && (
          <motion.div
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            className="mt-6 border-t-2 border-[#111] pt-5 text-center font-display text-3xl italic"
          >
            Your part is signed.
          </motion.div>
        )}
      </div>
    </div>
  )
}

/**
 * Page for one match. Loads the match, shows the header with a Block button,
 * and switches between the Chat, Compatibility and Agreement tabs.
 */
export function MatchDetail({ matchId }: { matchId: string }) {
  const [match, setMatch] = useState<Match | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'Chat' | 'Compatibility' | 'Agreement'>('Chat')
  const [ended, setEnded] = useState(false)
  const [blocking, setBlocking] = useState(false)
  const router = useRouter()
  const otherId = match?.otherUser.id
  // If either person blocks, the chat closes right away on both phones.
  useEffect(() => {
    if (!otherId) return
    const socket = getSocket()
    // Close the chat if the block involves the other person.
    const onBlocked = ({ blockerId, blockedId }: { blockerId: string; blockedId: string }) => {
      if (blockerId === otherId || blockedId === otherId) setEnded(true)
    }
    socket.on('blocked', onBlocked)
    return () => {
      socket.off('blocked', onBlocked)
    }
  }, [otherId])
  // Ask for confirmation, block the other person, then go back to the matches list.
  async function block() {
    if (
      !match ||
      blocking ||
      !window.confirm(
        `Block ${match.otherUser.name}? They won't be able to see or message you. You can unblock from your profile.`,
      )
    )
      return
    setBlocking(true)
    try {
      await blockUser(match.otherUser.id)
      router.push('/matches')
    } catch {
      setBlocking(false)
    }
  }
  // Find this match in the user's match list.
  useEffect(() => {
    let active = true
    void getMatches()
      .then((items) => {
        if (active) setMatch((items as Match[]).find((item) => item.matchId === matchId) ?? null)
      })
      .catch(() => {
        if (active) setMatch(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [matchId])
  // Shown after a block closed the conversation. This early return comes after every hook on purpose,
  // because React needs the same hooks to run in the same order on every render.
  if (ended)
    return (
      <main className="mx-auto min-h-screen max-w-3xl px-5 py-24 text-center">
        <div className="mx-auto max-w-md border-2 border-[#111] bg-[#f4efe6] p-10 shadow-[8px_8px_0_#111]">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest">Conversation closed</p>
          <h1 className="mt-4 font-display text-5xl leading-none">This chat is no longer available.</h1>
          <Link
            href="/matches"
            className="mt-7 inline-flex border-2 border-[#111] bg-[#ff4d2e] px-5 py-3 font-mono text-[10px] font-bold uppercase text-white shadow-[3px_3px_0_#111]"
          >
            Back to matches
          </Link>
        </div>
      </main>
    )
  // Loading state.
  if (loading)
    return (
      <main
        className="mx-auto grid min-h-[60vh] max-w-3xl place-items-center px-5 text-center font-mono text-xs uppercase tracking-[.16em] text-[#111]/60"
        role="status"
      >
        Opening your conversation…
      </main>
    )
  // The match was not found, for example because it was removed.
  if (!match)
    return (
      <main className="mx-auto min-h-screen max-w-3xl px-5 py-24 text-center">
        <div className="mx-auto max-w-md border-2 border-[#111] bg-[#c8ff3d] p-10 shadow-[8px_8px_0_#111]">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest">
            404 / flatmate not found
          </p>
          <h1 className="mt-4 font-display text-6xl leading-none">Not this one.</h1>
          <p className="mt-4 text-sm">
            This match may have moved on. There are plenty more good humans out there.
          </p>
          <Link
            href="/matches"
            className="mt-7 inline-flex border-2 border-[#111] bg-[#ff4d2e] px-5 py-3 font-mono text-[10px] font-bold uppercase text-white shadow-[3px_3px_0_#111]"
          >
            Back to matches
          </Link>
        </div>
      </main>
    )
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-5 pb-28 pt-8 md:px-8 md:pt-12">
      {/* Back link */}
      <Link
        href="/matches"
        className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest"
      >
        <ArrowLeft size={16} /> All matches
      </Link>
      {/* Header: avatar, name, score and Block button */}
      <div className="mt-8 flex flex-wrap items-end justify-between gap-5 border-b-2 border-[#111] pb-6">
        <div className="flex items-center gap-4">
          <Avatar
            src={match.otherUser.avatar}
            seed={match.otherUser.id}
            gender={match.otherUser.gender}
            name={match.otherUser.name}
            className="size-20 rounded-2xl border-2 border-[#111] bg-[#c8ff3d]"
          />
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ff4d2e]">
              {match.otherUser.occupation} / {match.otherUser.city}
            </p>
            <h1 className="mt-2 font-display text-6xl leading-none">
              {match.otherUser.name}
              <span className="text-[#ff4d2e]">.</span>
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 border-2 border-[#111] bg-[#c8ff3d] px-4 py-3 font-mono text-[10px] font-black uppercase">
            <Sparkles size={16} /> {match.score}% match
          </div>
          <button
            type="button"
            onClick={() => void block()}
            disabled={blocking}
            className="flex items-center gap-2 border-2 border-[#111] bg-white px-4 py-3 font-mono text-[10px] font-black uppercase transition hover:bg-[#111] hover:text-white disabled:opacity-50"
          >
            <Ban size={15} /> {blocking ? 'Blocking…' : 'Block'}
          </button>
        </div>
      </div>
      {/* Tabs */}
      <div className="mt-6 flex gap-1 border-b-2 border-[#111]">
        {(['Chat', 'Compatibility', 'Agreement'] as const).map((item) => (
          <button
            key={item}
            onClick={() => setTab(item)}
            className={`border-2 border-b-0 border-[#111] px-4 py-3 font-mono text-[10px] font-bold uppercase ${tab === item ? 'bg-[#111] text-white' : 'bg-transparent'}`}
          >
            {item}
          </button>
        ))}
      </div>
      {/* Content of the active tab */}
      <div className="mt-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.2 }}
          >
            {tab === 'Chat' && <ChatTab matchId={matchId} name={match.otherUser.name} />}
            {tab === 'Compatibility' && <CompatibilityTab matchId={matchId} />}
            {tab === 'Agreement' && (
              <AgreementTab matchId={matchId} otherUserId={match.otherUser.id} them={match.otherUser} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  )
}
