import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Mail, Github, MessageCircle, Send, Radio } from 'lucide-react'
import { profile } from '../data/content.js'

function useDiscordStatus(userId) {
  const [status, setStatus] = useState(null)
  useEffect(() => {
    let cancelled = false
    let timer
    const fetchStatus = async () => {
      try {
        const res = await fetch(`https://api.lanyard.rest/v1/users/${userId}`)
        if (!res.ok) throw new Error('Lanyard unavailable')
        const json = await res.json()
        if (!cancelled && json.success) {
          setStatus(json.data.discord_status)
          timer = setTimeout(fetchStatus, 30000)
        }
      } catch {
        if (!cancelled) setStatus('online')
      }
    }
    fetchStatus()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [userId])
  return status
}

export default function Contact() {
  const status = useDiscordStatus(profile.discordUserId)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(null)
  const formRef = useRef(null)

  const statusColor =
    status === 'online' ? '#67d5ff' : status === 'idle' ? '#ffd180' : status === 'dnd' ? '#ff7a59' : '#94a3b8'
  const statusLabel = status
    ? { online: 'Online', idle: 'Idle', dnd: 'Do Not Disturb', offline: 'Offline' }[status] || 'Offline'
    : 'Connecting...'

  const onSubmit = async (e) => {
    e.preventDefault()
    if (sending) return
    setSending(true)
    setSent(null)
    try {
      const res = await fetch(profile.formspree, {
        method: 'POST',
        body: new FormData(formRef.current),
        headers: { Accept: 'application/json' },
      })
      if (!res.ok) throw new Error('Failed')
      setSent(true)
      formRef.current.reset()
    } catch {
      setSent(false)
    } finally {
      setSending(false)
    }
  }

  return (
    <section id="contact" className="relative overflow-hidden px-6 py-28">
      <div className="relative mx-auto max-w-4xl text-center">
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.75 }}
        >
          <div className="mx-auto mb-7 flex h-18 w-18 items-center justify-center rounded-2xl border border-[#ff7a59]/35 bg-[#ff7a59]/12 shadow-[0_0_45px_rgba(255,122,89,0.28)] float-slow">
            <Radio size={30} className="text-[#ffd180]" />
          </div>

          <p className="font-mono text-xs tracking-[0.28em] text-[#67d5ff] uppercase">08 · Radio Tower</p>
          <h2 className="font-display mt-3 text-4xl font-bold text-white sm:text-6xl">
            Let's <span className="shinkai-shimmer">connect</span>
          </h2>
          {/* Animated broadcast equalizer waveform */}
          <div className="mx-auto mt-4 flex h-5 items-end justify-center gap-1" aria-hidden="true">
            {[0, 0.25, 0.5, 0.15, 0.4, 0.65, 0.2].map((d, i) => (
              <span
                key={i}
                className="wave-bar w-1 rounded-full bg-gradient-to-t from-[#ff7a59] to-[#ffd180]"
                style={{ height: `${10 + (i % 3) * 5}px`, animationDelay: `${d}s` }}
              />
            ))}
          </div>
          <p className="mx-auto mt-4 max-w-lg text-[#d7e5f8]/85">
            Always open to discussing new projects, infrastructure ideas, or a good anime recommendation.
          </p>
        </motion.div>

        <div className="mt-12 grid gap-6 text-left md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <a
              href={`mailto:${profile.email}`}
              className="dusk-panel hud-corners glow-border holo-sweep flex items-center gap-4 rounded-2xl p-5"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ff7a59]/18 text-[#ff8e6e]">
                <Mail size={19} />
              </span>
              <div>
                <p className="text-sm font-medium text-white">{profile.email}</p>
                <p className="text-xs text-[#d7e5f8]/60">Drop me an email anytime</p>
              </div>
            </a>

            <a
              href={profile.github}
              target="_blank"
              rel="noopener noreferrer"
              className="dusk-panel hud-corners glow-border holo-sweep flex items-center gap-4 rounded-2xl p-5"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ffd180]/16 text-[#ffd180]">
                <Github size={19} />
              </span>
              <div>
                <p className="text-sm font-medium text-white">GitHub</p>
                <p className="text-xs text-[#d7e5f8]/60">See my code and contributions</p>
              </div>
            </a>

            <a
              href={profile.discordUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="dusk-panel hud-corners glow-border holo-sweep flex items-center gap-4 rounded-2xl p-5"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#67d5ff]/16 text-[#67d5ff]">
                <MessageCircle size={19} />
              </span>
              <div>
                <p className="flex items-center gap-2 text-sm font-medium text-white">
                  Discord: {profile.discordHandle}
                  <span className="status-dot inline-block h-2 w-2 rounded-full" style={{ background: statusColor }} />
                  <span className="font-mono text-[10px]" style={{ color: statusColor }}>{statusLabel}</span>
                </p>
                <p className="text-xs text-[#d7e5f8]/60">Fastest way to reach me</p>
              </div>
            </a>
          </div>

          <form
            ref={formRef}
            onSubmit={onSubmit}
            className="dusk-panel hud-corners glow-border flex flex-col gap-4 rounded-2xl p-6"
          >
            <input
              type="text"
              name="name"
              placeholder="Your Name"
              required
              className="dusk-input rounded-xl px-4 py-3 text-sm text-white placeholder-[#d7e5f8]/45 outline-none transition-colors"
            />
            <input
              type="email"
              name="email"
              placeholder="Your Email"
              required
              className="dusk-input rounded-xl px-4 py-3 text-sm text-white placeholder-[#d7e5f8]/45 outline-none transition-colors"
            />
            <input type="hidden" name="_subject" value="New message from mayank.is-a.dev" />
            <textarea
              name="message"
              placeholder="Your Message"
              rows="5"
              required
              className="dusk-input resize-none rounded-xl px-4 py-3 text-sm text-white placeholder-[#d7e5f8]/45 outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={sending}
              className="btn-glow btn-primary flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm disabled:opacity-60"
            >
              <Send size={15} />
              {sending ? 'Transmitting...' : 'Send Transmission'}
            </button>
            {sent === true && (
              <p className="text-sm text-[#67d5ff]">Signal received — your message has been sent!</p>
            )}
            {sent === false && (
              <p className="text-sm text-[#ff7a59]">Transmission failed. Please try again or email me directly.</p>
            )}
          </form>
        </div>
      </div>
    </section>
  )
}
