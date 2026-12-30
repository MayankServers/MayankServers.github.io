import { useState } from 'react'
import { motion } from 'framer-motion'
import { useQualityTier } from '../hooks/useEnvironment.js'
import { skills } from '../data/content.js'
import { ambientAudio } from '../utils/ambientAudio.js'

function OrbitalNode({ skill, size, angle, radiusX, radiusY, index, floating, onHover, active }) {
  return (
    <div
      className="absolute left-1/2 top-1/2"
      style={{
        width: 0,
        height: 0,
        transform: `translate(${Math.cos(angle) * radiusX}px, ${Math.sin(angle) * radiusY}px)`,
      }}
    >
      <button
        type="button"
        onMouseEnter={() => {
          ambientAudio.playUiClick(580)
          onHover(skill)
        }}
        onFocus={() => onHover(skill)}
        className={`group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center focus:outline-none ${
          floating ? 'float-slow' : ''
        }`}
        style={floating ? { animationDelay: `${index * 0.65}s` } : undefined}
      >
        <span
          className={`flex items-center justify-center rounded-2xl border bg-[#142038]/95 font-mono text-xs font-semibold backdrop-blur-md transition-all duration-300 ${
            active ? 'scale-110 border-[#ffd180]' : 'border-white/15 group-hover:scale-105'
          }`}
          style={{
            width: size,
            height: size,
            boxShadow: `0 0 22px ${skill.color}33, inset 0 0 12px ${skill.color}22`,
            color: skill.color,
          }}
        >
          <span>{skill.name.slice(0, 2).toUpperCase()}</span>
        </span>
        <span className="mt-1.5 whitespace-nowrap rounded-md bg-[#0f182a]/92 px-2 py-0.5 font-mono text-[10px] text-[#e6eefc]">
          {skill.name}
        </span>
      </button>
    </div>
  )
}

export default function Skills() {
  const tier = useQualityTier()
  const floating = tier !== 'low'
  const [selected, setSelected] = useState(skills[0])
  const inner = skills.slice(0, 4)
  const outer = skills.slice(4)

  return (
    <section id="skills" className="relative px-6 py-28">
      <div className="mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.75 }}
          className="text-center"
        >
          <p className="font-mono text-xs tracking-[0.28em] text-[#67d5ff] uppercase">05 · Stack</p>
          <h2 className="font-display mt-3 text-4xl font-bold text-white sm:text-5xl">
            Twilight <span className="text-[#ffd180]">constellation</span>
          </h2>
          <p className="mx-auto mt-3 max-w-md text-[#d7e5f8]/75">
            Hover any orbiting node to inspect its role in the stack.
          </p>
        </motion.div>

        {/* Desktop interactive constellation */}
        <div className="dusk-panel relative mx-auto mt-12 hidden h-[560px] max-w-4xl overflow-hidden rounded-[2rem] md:block">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,122,89,0.12),transparent_58%)]" />
          {[
            ['w-[78%] h-[78%]', 'border-[#67d5ff]/20'],
            ['w-[52%] h-[54%]', 'border-[#ff7a59]/25'],
          ].map(([size, color]) => (
            <div
              key={size}
              className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border ${size} ${color}`}
            />
          ))}

          {/* Interactive center readout */}
          <div className="absolute left-1/2 top-1/2 z-10 flex h-34 w-34 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-[#ffd180]/40 bg-[#101a2e]/95 p-4 text-center shadow-[0_0_55px_rgba(255,122,89,0.22)]">
            <span className="font-display text-sm font-bold text-white">{selected.name}</span>
            <span className="mt-1 text-[10px] leading-snug text-[#d7e5f8]/75">{selected.desc}</span>
          </div>

          {inner.map((s, i) => (
            <OrbitalNode
              key={s.name}
              skill={s}
              size={52}
              angle={(i / inner.length) * Math.PI * 2 + Math.PI / 4}
              radiusX={205}
              radiusY={135}
              index={i}
              floating={floating}
              onHover={setSelected}
              active={selected.name === s.name}
            />
          ))}
          {outer.map((s, i) => (
            <OrbitalNode
              key={s.name}
              skill={s}
              size={48}
              angle={(i / outer.length) * Math.PI * 2}
              radiusX={335}
              radiusY={205}
              index={i + 4}
              floating={floating}
              onHover={setSelected}
              active={selected.name === s.name}
            />
          ))}
        </div>

        {/* Mobile grid fallback */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 md:hidden">
          {skills.map((s, i) => (
            <motion.div
              key={s.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.65, delay: (i % 4) * 0.08 }}
              className="dusk-panel rounded-2xl p-5"
            >
              <div className="flex items-center gap-3">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-[#121c30] font-mono text-xs font-bold"
                  style={{ color: s.color }}
                >
                  {s.name.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <h3 className="font-display font-semibold text-white">{s.name}</h3>
                  <p className="mt-0.5 text-xs text-[#d7e5f8]/70">{s.desc}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
