import { motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { profile } from '../data/content.js'

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.14, delayChildren: 0.2 } },
}
const item = {
  hidden: { opacity: 0, y: 28 },
  show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] } },
}

export default function Hero() {
  return (
    <section id="home" className="relative flex min-h-screen items-center overflow-hidden">
      {/* Left copy */}
      <div className="pointer-events-none relative z-10 mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-10 px-6 pt-28 pb-20 md:grid-cols-2 md:pt-16">
        <motion.div variants={container} initial="hidden" animate="show" className="pointer-events-auto">
          <motion.div variants={item}>
            <span className="glass glow-border inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm text-[#c9c3e8]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#24a8ff] shadow-[0_0_8px_#24a8ff]" />
              Hello, I'm
            </span>
          </motion.div>

          <motion.h1
            variants={item}
            className="font-display mt-5 bg-gradient-to-br from-white via-[#e4dcff] to-[#b26bff] bg-clip-text text-6xl font-bold leading-[1.05] text-transparent sm:text-7xl lg:text-8xl"
          >
            {profile.shortName}
            <span className="gradient-text block">{profile.name.split(' ')[1]}</span>
          </motion.h1>

          <motion.p variants={item} className="font-display mt-4 text-xl tracking-[0.25em] text-[#24a8ff] uppercase">
            {profile.tagline}
          </motion.p>

          <motion.p variants={item} className="mt-6 max-w-md leading-relaxed text-[#c9c3e8]/85">
            {profile.intro}
          </motion.p>

          <motion.div variants={item} className="mt-9 flex flex-wrap gap-4">
            <a href="#projects" className="btn-glow btn-primary rounded-xl px-7 py-3.5 font-medium text-white">
              Explore My Work
            </a>
            <a href="#about" className="btn-glow btn-secondary rounded-xl px-7 py-3.5 font-medium text-white">
              About Me
            </a>
          </motion.div>
        </motion.div>

        {/* Right side is the 3D canvas, positioned absolutely behind everything */}
        <div className="hidden md:block" aria-hidden="true" />
      </div>

      {/* Scroll indicator */}
      <motion.a
        href="#about"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6, duration: 1 }}
        className="absolute bottom-7 left-1/2 z-10 -translate-x-1/2 text-[#c9c3e8]/60 transition-colors hover:text-white"
        aria-label="Scroll to about section"
      >
        <span className="glass flex h-12 w-7 items-start justify-center rounded-full p-1.5">
          <span className="scroll-dot h-2 w-2 rounded-full bg-[#8b3dff] shadow-[0_0_8px_#8b3dff]" />
        </span>
        <ChevronDown size={14} className="mx-auto mt-1" />
      </motion.a>
    </section>
  )
}
