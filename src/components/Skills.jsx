import { lazy, Suspense, useState } from 'react'
import { motion } from 'framer-motion'
import { useWebGLAvailable } from '../hooks/useEnvironment.js'
import { skills } from '../data/content.js'

const SkillsOrbit = lazy(() => import('./three/SkillsOrbit.jsx'))

export default function Skills() {
  const [hovered, setHovered] = useState(null)
  const webgl = useWebGLAvailable()

  return (
    <section id="skills" className="relative px-6 py-28">
      <div className="mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.8 }}
          className="text-center"
        >
          <p className="text-sm tracking-[0.3em] text-[#24a8ff] uppercase">03 · Skills</p>
          <h2 className="font-display mt-3 text-4xl font-bold sm:text-5xl">
            My <span className="gradient-text">tech constellation</span>
          </h2>
          <p className="mx-auto mt-4 max-w-md text-[#c9c3e8]/75">
            Technologies I use every day, orbiting the core of everything I build.
          </p>
        </motion.div>

        <div className="relative mt-8 h-[420px] sm:h-[500px]">
          {webgl ? (
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center">
                  <div className="h-16 w-16 animate-spin rounded-full border-2 border-[#8b3dff]/30 border-t-[#8b3dff]" />
                </div>
              }
            >
              <SkillsOrbit skills={skills} onHover={setHovered} />
            </Suspense>
          ) : (
            /* Fallback grid when WebGL unavailable */
            <div className="flex h-full flex-wrap items-center justify-center gap-4">
              {skills.map((s) => (
                <span
                  key={s.name}
                  className="glass glow-border rounded-xl px-5 py-3 font-medium text-white"
                >
                  {s.name}
                </span>
              ))}
            </div>
          )}

          {/* Hover label */}
          {hovered && (
            <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2">
              <span className="glass glow-border rounded-full px-5 py-2 font-display text-sm font-semibold text-white shadow-[0_0_24px_rgba(139,61,255,0.4)]">
                {hovered}
              </span>
            </div>
          )}
        </div>

        {/* Skill descriptions */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {skills.slice(0, 4).map((s, i) => (
            <motion.div
              key={s.name}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: i * 0.1 }}
              className="glass glow-border rounded-2xl p-5"
            >
              <h3 className="font-display font-semibold text-white">{s.name}</h3>
              <p className="mt-1 text-sm text-[#c9c3e8]/75">{s.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
