import { motion } from 'framer-motion'
import { useQualityTier } from '../hooks/useEnvironment.js'
import { skills } from '../data/content.js'

// Technology map: concentric orbital rings rendered in pure CSS. Nodes orbit
// only on the 'high' tier; elsewhere the layout is static — no rAF, no WebGL.
function OrbitalNode({ skill, size, angle, radiusX, radiusY, ringIndex, orbiting }) {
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
          transform: `translate(-50%, -50%) translateX(${Math.cos(angle) * radiusX}px) translateY(${Math.sin(angle) * radiusY}px)`,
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

        {/* Three-dimensional constellation map — desktop */}
        <div className="relative mx-auto mt-12 hidden h-[460px] max-w-4xl overflow-hidden rounded-[2rem] border border-white/10 bg-[#0b0916]/65 shadow-[0_30px_100px_rgba(0,0,0,0.3)] md:block">
          <div
            className="absolute inset-0 opacity-50"
            style={{
              backgroundImage: 'radial-gradient(rgba(190,160,255,0.34) 1px, transparent 1px)',
              backgroundSize: '32px 32px',
              maskImage: 'radial-gradient(ellipse at center, black 15%, transparent 78%)',
            }}
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(96,50,170,0.18),transparent_62%)]" />
          {/* orbital planes */}
          {[['w-[72%] h-[66%]', 'border-[#8b5cf6]/25'], ['w-[52%] h-[46%]', 'border-[#3b82f6]/20']].map(([size, color], i) => (
            <div
              key={size}
              className={`absolute left-1/2 top-1/2 rounded-full border ${size} ${color}`}
              style={{
                transform: `translate(-50%, -50%) rotateX(${62 - i * 8}deg) rotateZ(${i ? -18 : 14}deg)`,
                boxShadow: '0 0 32px rgba(139,92,246,0.08)',
              }}
            />
          ))}
          <div className="absolute left-1/2 top-1/2" style={{ transform: 'perspective(900px) rotateX(8deg)' }}>
            <div
              className="flex h-28 w-28 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#b26bff]/40 bg-[#17102b]/90 shadow-[0_0_70px_rgba(139,61,255,0.35),inset_0_0_30px_rgba(139,61,255,0.25)]"
            >
              <span className="font-display text-xs tracking-[0.2em] text-[#d4b5ff]">MY STACK</span>
            </div>
          </div>
          {inner.map((s, i) => (
            <OrbitalNode key={s.name} skill={s} size={58} angle={(i / inner.length) * Math.PI * 2} radiusX={190} radiusY={100} ringIndex={0} orbiting={orbiting} />
          ))}
          {outer.map((s, i) => (
            <OrbitalNode key={s.name} skill={s} size={52} angle={(i / outer.length) * Math.PI * 2 + 0.6} radiusX={285} radiusY={150} ringIndex={1} orbiting={orbiting} />
          ))}
          <span className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full border border-white/10 bg-black/30 px-4 py-1.5 text-[10px] tracking-[0.18em] text-[#c9c3e8]/50 uppercase">
            Hover a node to explore
          </span>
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
