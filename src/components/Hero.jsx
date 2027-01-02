import { motion } from 'framer-motion'
import { ChevronDown, Terminal, Mail, Film, Square } from 'lucide-react'
import { profile } from '../data/content.js'
import { ambientAudio } from '../utils/ambientAudio.js'

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12, delayChildren: 0.15 } },
}
const item = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.75, ease: [0.22, 1, 0.36, 1] } },
}

export default function Hero({
  onOpenTerminal,
  inspectBusy = false,
  tourActive = false,
  onToggleTour,
  onInspectBillboard,
}) {
  return (
    <section id="home" className="relative flex min-h-screen items-end overflow-hidden pb-20 pt-28 md:items-center md:pb-16">
      <div className="pointer-events-none relative z-10 mx-auto w-full max-w-7xl px-6">
        <div className="relative max-w-2xl">
          {/* Soft radial dark vignette anchored behind the hero text block for crisp legibility */}
          <div
            className="pointer-events-none absolute -inset-x-10 -inset-y-8 -z-10 rounded-full transition-opacity duration-300"
            style={{
              opacity: inspectBusy ? 0 : 1,
              background:
                'radial-gradient(ellipse 62% 58% at 40% 50%, rgba(10,7,24,0.46) 0%, rgba(12,8,28,0.20) 56%, transparent 100%)',
            }}
            aria-hidden="true"
          />

          <div
            style={{
              opacity: inspectBusy ? 0 : 1,
              transition: 'opacity 0.28s ease',
            }}
            className={inspectBusy ? 'pointer-events-none' : 'pointer-events-auto'}
          >
            <motion.div variants={container} initial="hidden" animate="show">
            <motion.p
              variants={item}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#ffd180]/20 bg-[#071018]/72 px-2.5 py-1 font-mono text-[9.5px] tracking-[0.14em] text-[#ffd180] uppercase backdrop-blur-sm drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)] sm:px-3 sm:text-[11px] sm:tracking-[0.22em]"
            >
              {profile.role} · New Delhi, IN
            </motion.p>

            <motion.h1
              variants={item}
              className="font-display mt-3 text-6xl font-bold leading-[0.98] tracking-[-0.03em] text-white drop-shadow-[0_8px_32px_rgba(8,12,24,0.8)] sm:text-7xl lg:text-[5.8rem]"
            >
              {profile.shortName}
              <span className="shinkai-shimmer block">{profile.name.split(' ')[1]}</span>
            </motion.h1>

            <motion.p
              variants={item}
              className="mt-5 max-w-lg text-base leading-relaxed text-[#eef3fd]/95 drop-shadow-[0_4px_20px_rgba(6,10,20,0.92)] sm:text-lg"
            >
              {profile.intro}
            </motion.p>

            <motion.div variants={item} className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#projects"
                onClick={() => ambientAudio.playUiClick(620)}
                className="btn-glow btn-primary rounded-xl px-6 py-3 text-sm"
              >
                Explore Projects
              </a>
              <button
                type="button"
                onClick={() => {
                  ambientAudio.playUiClick(660)
                  onToggleTour?.()
                }}
                className={`flex items-center gap-2 rounded-xl border px-4.5 py-3 text-sm font-medium backdrop-blur-md transition-all ${
                  tourActive
                    ? 'border-[#ff762e]/60 bg-[#ff762e]/22 text-[#ffe5cb] hover:bg-[#ff762e]/32'
                    : 'border-[#00e5ff]/45 bg-[#07182c]/70 text-[#8ef0ff] hover:border-[#00e5ff]/80 hover:bg-[#00e5ff]/18 hover:text-white'
                }`}
              >
                {tourActive ? <Square size={13} className="fill-current" /> : <Film size={15} />}
                {tourActive ? 'Skip Intro' : 'Watch Cinematic Tour'}
              </button>
              <button
                type="button"
                onClick={() => {
                  ambientAudio.playUiClick(700)
                  onOpenTerminal()
                }}
                className="btn-glow btn-secondary flex items-center gap-2 rounded-xl px-4.5 py-3 text-sm"
              >
                <Terminal size={15} className="text-[#ffd180]" />
                Terminal
              </button>
              <a
                href="#contact"
                onClick={() => ambientAudio.playUiClick(580)}
                className="flex items-center gap-2 rounded-xl border border-white/14 bg-[#0d1626]/62 px-4 py-3 text-sm font-medium text-[#d7e5f8] backdrop-blur-md transition-all hover:border-[#67d5ff]/55 hover:text-white"
              >
                <Mail size={15} className="text-[#67d5ff]" />
                Contact
              </a>
            </motion.div>

            {/* Accessible keyboard/touch quick triggers matching 3D clickable billboards */}
            <motion.div
              variants={item}
              className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[10px] tracking-[0.14em] text-[#d7e5f8]/72 uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]"
            >
              <span>Inspect:</span>
              <button
                type="button"
                onClick={() => {
                  ambientAudio.playUiClick(640)
                  onInspectBillboard?.('devlab')
                }}
                className="rounded border border-[#ff762e]/40 bg-[#ff762e]/12 px-2 py-0.5 text-[#ffb86c] transition-colors hover:border-[#ff762e] hover:text-white"
              >
                DEV.LAB
              </button>
              <button
                type="button"
                onClick={() => {
                  ambientAudio.playUiClick(680)
                  onInspectBillboard?.('anime')
                }}
                className="rounded border border-[#00e5ff]/40 bg-[#00e5ff]/12 px-2 py-0.5 text-[#7ceeff] transition-colors hover:border-[#00e5ff] hover:text-white"
              >
                ANIME 129+
              </button>
              <span className="text-[#d7e5f8]/58">· C Drone · E Vending · T OS</span>
            </motion.div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Scroll indicator (fades out during Inspect or Tour mode) */}
      <motion.a
        href="#about"
        initial={{ opacity: 0 }}
        animate={{ opacity: inspectBusy ? 0 : 1 }}
        transition={{ delay: inspectBusy ? 0 : 1.3, duration: 0.4 }}
        className={`absolute bottom-6 left-1/2 z-10 -translate-x-1/2 text-[#d7e5f8]/65 transition-colors hover:text-white ${
          inspectBusy ? 'pointer-events-none' : ''
        }`}
        aria-label="Scroll to about section"
      >
        <span className="glass flex h-11 w-6 items-start justify-center rounded-full p-1">
          <span className="scroll-dot h-2 w-2 rounded-full bg-[#ff7a59] shadow-[0_0_8px_#ff7a59]" />
        </span>
        <ChevronDown size={13} className="mx-auto mt-1" />
      </motion.a>
    </section>
  )
}
