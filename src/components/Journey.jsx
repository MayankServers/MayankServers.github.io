import { useState } from 'react'
import { motion } from 'framer-motion'
import { Flag, Server, Lock, Globe, TrainFront } from 'lucide-react'
import { ambientAudio } from '../utils/ambientAudio.js'

const milestones = [
  {
    code: 'STA-01',
    icon: Flag,
    year: '2023',
    title: 'First hosting platforms',
    text: 'Launched Mayank Servers, Light Hosting, and Aorzo Hosting — hands-on experience running real hosting platforms and managing servers for users.',
    tags: ['Web Hosting', 'Server Management'],
  },
  {
    code: 'STA-02',
    icon: Globe,
    year: '2024',
    title: 'iShort URL Shortener',
    text: 'Built and operated a URL shortening service providing quick, easy link shortening. Later sunset as focus shifted to developer tooling.',
    tags: ['Web Service'],
  },
  {
    code: 'STA-03',
    icon: Server,
    year: '2024',
    title: 'Free Subdomain Registry',
    text: 'Opened a free subdomain registry so anyone can register and manage their own subdomains, built for scalability and a smooth user experience.',
    tags: ['Python', 'JavaScript'],
    current: true,
  },
  {
    code: 'STA-04',
    icon: Lock,
    year: 'NOW',
    title: 'SSL Generator',
    text: 'Automated SSL certificate issuance and lifecycle management with Next.js, Prisma, ACME DNS-01, and Cloudflare DNS automation.',
    tags: ['Next.js', 'Cloudflare', 'SSL/TLS'],
    current: true,
  },
]

export default function Journey() {
  const [selected, setSelected] = useState(3)

  return (
    <section id="journey" className="relative px-6 py-28">
      <div className="mx-auto max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.75 }}
          className="text-center"
        >
          <p className="font-mono text-xs tracking-[0.28em] text-[#67d5ff] uppercase">03 · Sky-Train Line</p>
          <h2 className="font-display mt-3 text-4xl font-bold text-white sm:text-5xl">
            The route <span className="text-[#ffd180]">so far</span>
          </h2>
          <p className="mt-3 font-mono text-[11px] tracking-[0.18em] text-[#d7e5f8]/55 uppercase">
            Click any station stop to inspect
          </p>
        </motion.div>

        <div className="dusk-panel hud-corners relative mt-12 overflow-hidden rounded-3xl p-6 sm:p-10">
          {/* Rail header strip */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4 font-mono text-[11px] text-[#d7e5f8]/70">
            <span className="flex items-center gap-2 text-[#ffd180]">
              <TrainFront size={15} className="text-[#ff7a59]" />
              DEV-EXPRESS // LINE 03
            </span>
            <span className="text-[#67d5ff]">{milestones[selected].code} · {milestones[selected].year}</span>
          </div>

          <div className="relative">
            {/* Vertical glowing transit track with traveling pulse */}
            <div
              className="absolute left-[19px] top-0 h-full w-[2px] overflow-hidden rounded-full bg-white/12"
              aria-hidden="true"
            >
              <div className="rail-pulse h-16 w-full bg-gradient-to-b from-transparent via-[#ff7a59] to-[#ffd180]" />
            </div>

            <div className="flex flex-col gap-5">
              {milestones.map((m, i) => {
                const isSelected = selected === i
                return (
                  <button
                    key={m.code}
                    type="button"
                    onClick={() => {
                      ambientAudio.playUiClick(520 + i * 65)
                      setSelected(i)
                    }}
                    className={`group relative flex w-full items-start gap-5 rounded-2xl border p-4 pl-14 text-left transition-all duration-300 ${
                      isSelected
                        ? 'border-[#ff7a59]/50 bg-[#1a2944]/85 shadow-[0_12px_36px_rgba(255,122,89,0.14)]'
                        : 'border-white/8 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]'
                    }`}
                  >
                    {/* Station node */}
                    <span
                      className={`absolute left-1.5 top-4 flex h-9 w-9 items-center justify-center rounded-xl border transition-all ${
                        isSelected
                          ? 'border-[#ff7a59] bg-[#ff7a59] text-[#101829] shadow-[0_0_20px_rgba(255,122,89,0.5)]'
                          : 'border-white/15 bg-[#121c30] text-[#67d5ff]'
                      }`}
                    >
                      <m.icon size={16} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-[11px] font-semibold tracking-widest text-[#ffd180]">
                          {m.code} · {m.year}
                        </span>
                        {m.current && (
                          <span className="flex items-center gap-1.5 rounded-full bg-[#67d5ff]/12 px-2.5 py-0.5 font-mono text-[10px] text-[#67d5ff]">
                            <span className="status-dot h-1.5 w-1.5 rounded-full bg-[#67d5ff]" />
                            Active
                          </span>
                        )}
                      </div>
                      <h3 className="font-display mt-1.5 text-lg font-semibold text-white">{m.title}</h3>
                      <p className={`mt-1.5 text-sm leading-relaxed text-[#d7e5f8]/80 ${isSelected ? '' : 'line-clamp-2'}`}>
                        {m.text}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {m.tags.map((t) => (
                          <span
                            key={t}
                            className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px] text-[#d7e5f8]/80"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
