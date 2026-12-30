import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Mail, Github, MessageCircle, Send } from 'lucide-react'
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

// Subtle drifting particles on a 2D canvas (cheap, mobile-friendly)
function ContactParticles() {
  const canvasRef = useRef(null)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let raf
    const mobile = window.innerWidth < 768
    const count = mobile ? 24 : 55
    const parts = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.4 + 0.4,
      vx: (Math.random() - 0.5) * 0.0004,
      vy: -(Math.random() * 0.0006 + 0.0002),
      o: Math.random() * 0.4 + 0.1,
      c: Math.random() > 0.5 ? '139,61,255' : '36,168,255',
    }))
    const resize = () => {
      canvas.width = canvas.offsetWidth
      canvas.height = canvas.offsetHeight
    }
    resize()
    window.addEventListener('resize', resize)
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      parts.forEach((p) => {
        ctx.beginPath()
        ctx.arc(p.x * canvas.width, p.y * canvas.height, p.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${p.c},${p.o})`
        ctx.fill()
        p.x += p.vx
        p.y += p.vy
        if (p.y < -0.02) p.y = 1.02
        if (p.x < -0.02) p.x = 1.02
        if (p.x > 1.02) p.x = -0.02
      })
      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [])
  return <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
}

export default function Contact() {
  const status = useDiscordStatus(profile.discordUserId)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(null)
  const formRef = useRef(null)

  const statusColor =
    status === 'online' ? '#4ade80' : status === 'idle' ? '#facc15' : status === 'dnd' ? '#f87171' : '#9ca3af'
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
      <ContactParticles />
      {/* Ambient glow */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[500px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-25 blur-[120px]"
        style={{ background: 'radial-gradient(ellipse, #8b3dff 0%, #24a8ff 55%, transparent 75%)' }}
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-4xl text-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.8 }}
        >
          {/* 3D-style glowing envelope */}
          <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8b3dff]/30 to-[#24a8ff]/30 shadow-[0_0_50px_rgba(139,61,255,0.4)] backdrop-blur-xl float-slow">
            <Mail size={34} className="text-white drop-shadow-[0_0_10px_rgba(179,107,255,0.8)]" />
          </div>

          <p className="text-sm tracking-[0.3em] text-[#24a8ff] uppercase">07 · Contact</p>
          <h2 className="font-display mt-3 text-4xl font-bold sm:text-6xl">
            Let's <span className="gradient-text">Connect!</span>
          </h2>
          <p className="mx-auto mt-5 max-w-lg text-[#c9c3e8]/85">
            I'm always open to discussing new opportunities, interesting projects, or just having a chat about
            technology and anime!
          </p>
        </motion.div>

        <div className="mt-12 grid gap-10 text-left md:grid-cols-2">
          {/* Links */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="flex flex-col gap-4"
          >
            <a
              href={`mailto:${profile.email}`}
              className="glass glow-border flex items-center gap-4 rounded-2xl p-5 transition-all hover:shadow-[0_0_30px_rgba(139,61,255,0.25)]"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#8b3dff]/30 to-[#24a8ff]/30 text-white">
                <Mail size={19} />
              </span>
              <div>
                <p className="text-sm font-medium text-white">{profile.email}</p>
                <p className="text-xs text-[#c9c3e8]/60">Drop me an email anytime</p>
              </div>
            </a>

            <a
              href={profile.github}
              target="_blank"
              rel="noopener noreferrer"
              className="glass glow-border flex items-center gap-4 rounded-2xl p-5 transition-all hover:shadow-[0_0_30px_rgba(139,61,255,0.25)]"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#8b3dff]/30 to-[#24a8ff]/30 text-white">
                <Github size={19} />
              </span>
              <div>
                <p className="text-sm font-medium text-white">GitHub</p>
                <p className="text-xs text-[#c9c3e8]/60">See my code and contributions</p>
              </div>
            </a>

            <a
              href={profile.discordUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="glass glow-border flex items-center gap-4 rounded-2xl p-5 transition-all hover:shadow-[0_0_30px_rgba(139,61,255,0.25)]"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#8b3dff]/30 to-[#24a8ff]/30 text-white">
                <MessageCircle size={19} />
              </span>
              <div>
                <p className="flex items-center gap-2 text-sm font-medium text-white">
                  Discord: {profile.discordHandle}
                  <span className="status-dot inline-block h-2 w-2 rounded-full" style={{ background: statusColor }} />
                  <span className="text-xs font-normal" style={{ color: statusColor }}>{statusLabel}</span>
                </p>
                <p className="text-xs text-[#c9c3e8]/60">Fastest way to reach me</p>
              </div>
            </a>
          </motion.div>

          {/* Form */}
          <motion.form
            ref={formRef}
            onSubmit={onSubmit}
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="glass glow-border flex flex-col gap-4 rounded-2xl p-6"
          >
            <input type="text" name="name" placeholder="Your Name" required
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-[#c9c3e8]/45 outline-none transition-colors focus:border-[#8b3dff]/60 focus:shadow-[0_0_16px_rgba(139,61,255,0.2)]" />
            <input type="email" name="email" placeholder="Your Email" required
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-[#c9c3e8]/45 outline-none transition-colors focus:border-[#8b3dff]/60 focus:shadow-[0_0_16px_rgba(139,61,255,0.2)]" />
            <input type="hidden" name="_subject" value="New message from mayank.is-a.dev" />
            <textarea name="message" placeholder="Your Message" rows="5" required
              className="resize-none rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-[#c9c3e8]/45 outline-none transition-colors focus:border-[#8b3dff]/60 focus:shadow-[0_0_16px_rgba(139,61,255,0.2)]" />
            <button
              type="submit"
              disabled={sending}
              className="btn-glow btn-primary flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 font-medium text-white disabled:opacity-60"
            >
              <Send size={16} />
              {sending ? 'Sending...' : 'Send Message'}
            </button>
            {sent === true && (
              <p className="text-sm text-[#4ade80]">Thank you! Your message has been sent successfully.</p>
            )}
            {sent === false && (
              <p className="text-sm text-[#f87171]">Sorry, something went wrong. Please try again or email me directly.</p>
            )}
          </motion.form>
        </div>
      </div>
    </section>
  )
}
