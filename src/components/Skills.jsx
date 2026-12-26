import { motion } from 'framer-motion'
import { useQualityTier } from '../hooks/useEnvironment.js'
import { skills } from '../data/content.js'

// Technology map: concentric orbital rings rendered in pure CSS. Nodes orbit
// only on the 'high' tier; elsewhere the layout is static — no rAF, no WebGL.
function OrbitalNode({ skill, size, angle, ringIndex, orbiting }) {
  const radius = 50 - ringIndex * 14 // % of container
  return (
    <div
      className="absolute left-1/2 top-1/2"
      style={{
        width: 0,
        height: 0,
        ...(orbiting
          ? {
              animation: `orbit-spin ${14 + ringIndex * 6}s linear infinite${ringIndex % 2 ? ' reverse' : ''}`,
            }
          : {}),
      }}
    >
      <div
        className="group absolute flex flex-col items-center"
        style={{
          transform: `translate(-50%, -50%) translateX(${Math.cos(angle) * radius}vmin) translateY(${Math.sin(angle) * radius * 0.45}vmin)`,
        }}
      >
        <span
          className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#12101f]/90 font-display text-xs font-semibold backdrop-blur-md transition-all duration-300 group-hover:scale-110"
          style={{
            width: size,
            height: size,
            boxShadow: `0 0 18px ${skill.color}33, inset 0 0 12px ${skill.color}22`,
            color: skill.color,
          }}
        >
          <span className="drop-shadow-[0_0_6px_currentColor]">{skill.name.slice(0, 2)}</span>
        </span>
        <span className="mt-1.5 whitespace-nowrap rounded-md bg-[#12101f]/85 px-2 py-0.5 text-[10px] text-[#c9c3e8] opacity-0 backdrop-blur-sm transition-opacity duration-300 group-hover:opacity-100">
          {skill.name}
        </span>
      </div>
    </div>
  )
}

export default function Skills() {
  const tier = useQualityTier()
  const orbiting = tier === 'high'
  const inner = skills.slice(0, 4)
  const outer = skills.slice(4)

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
          <p className="text-sm tracking-[0.3em] text-[#24a8ff] uppercase">04 · Skills</p>
          <h2 className="font-display mt-3 text-4xl font-bold sm:text-5xl">
            My <span className="gradient-text">technology map</span>
          </h2>
          <p className="mx-auto mt-4 max-w-md text-[#c9c3e8]/75">
            The stack I reach for every day, mapped as a constellation.
          </p>
        </motion.div>

        {/* Constellation map — desktop */}
        <div className="relative mx-auto mt-6 hidden h-[440px] max-w-3xl md:block" aria-hidden="true">
          {/* orbit rings */}
          {[50, 36].map((r, i) => (
            <div
              key={r}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/6"
              style={{ width: `${r * 2}vmin`, height: `${r * 0.9}vmin`, maxHeight: 400, maxWidth: 620 }}
            />
          ))}
          {/* core */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <div
              className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#2a1055] to-[#12081f]"
              style={{ boxShadow: '0 0 60px rgba(139,61,255,0.35), inset 0 0 30px rgba(139,61,255,0.25)' }}
            >
              <span className="font-display text-xs tracking-[0.2em] text-[#b26bff]">STACK</span>
            </div>
          </div>
          {inner.map((s, i) => (
            <OrbitalNode key={s.name} skill={s} size={56} angle={(i / inner.length) * Math.PI * 2} ringIndex={0} orbiting={orbiting} />
          ))}
          {outer.map((s, i) => (
            <OrbitalNode key={s.name} skill={s} size={50} angle={(i / outer.length) * Math.PI * 2 + 0.6} ringIndex={1} orbiting={orbiting} />
          ))}
        </div>

        {/* Grid fallback — mobile & low tier */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 md:hidden">
          {skills.map((s, i) => (
            <motion.div
              key={s.name}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: (i % 4) * 0.08 }}
              className="glass glow-border rounded-2xl p-5"
            >
              <div className="flex items-center gap-3">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#12101f] font-display text-xs font-bold"
                  style={{ color: s.color, boxShadow: `0 0 14px ${skill_glow(s.color)}` }}
                >
                  {s.name.slice(0, 2)}
                </span>
                <div>
                  <h3 className="font-display font-semibold text-white">{s.name}</h3>
                  <p className="mt-0.5 text-xs text-[#c9c3e8]/70">{s.desc}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

function skill_glow(color) {
  return `${color}30`
}
