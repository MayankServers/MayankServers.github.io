import { motion } from 'framer-motion'
import { Code2, Rocket, Tv } from 'lucide-react'
import { profile } from '../data/content.js'

const fadeUp = {
  hidden: { opacity: 0, y: 40 },
  show: { opacity: 1, y: 0, transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } },
}

const cards = [
  {
    icon: Code2,
    title: 'Full Stack Development',
    text: 'Building web applications end to end, from Python backends to modern JavaScript frontends.',
  },
  {
    icon: Rocket,
    title: 'Hosting & Infrastructure',
    text: 'Hands-on experience running hosting platforms, domain registry services, and SSL automation.',
  },
  {
    icon: Tv,
    title: 'Anime Enthusiast',
    text: `Off the clock you'll find me watching anime — ${profile.anime.length}+ series and counting.`,
  },
]

export default function About() {
  return (
    <section id="about" className="relative px-6 py-28">
      <div className="mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.8 }}
        >
          <p className="text-sm tracking-[0.3em] text-[#24a8ff] uppercase">01 · About</p>
          <h2 className="font-display mt-3 text-4xl font-bold sm:text-5xl">
            Behind the <span className="gradient-text">code</span>
          </h2>
        </motion.div>

        <div className="mt-14 grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            {profile.about.map((para, i) => (
              <motion.p
                key={i}
                variants={fadeUp}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, margin: '-60px' }}
                className={`leading-relaxed text-[#c9c3e8]/90 ${i > 0 ? 'mt-5' : ''}`}
              >
                {para}
              </motion.p>
            ))}

            {/* Stats */}
            <div className="mt-10 grid grid-cols-3 gap-4">
              {profile.stats.map((s, i) => (
                <motion.div
                  key={s.label}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7, delay: i * 0.12 }}
                  className="glass glow-border rounded-2xl p-5 text-center"
                >
                  <p className="font-display gradient-text text-3xl font-bold">{s.value}</p>
                  <p className="mt-1 text-xs text-[#c9c3e8]/70">{s.label}</p>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Floating glass cards */}
          <div className="relative flex flex-col justify-center gap-5">
            {cards.map((c, i) => (
              <motion.div
                key={c.title}
                initial={{ opacity: 0, x: 40 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.8, delay: i * 0.15 }}
                className={`glass glow-border rounded-2xl p-6 ${i === 1 ? 'float-slow md:ml-10' : i === 2 ? 'md:mr-10' : ''}`}
                style={i === 1 ? { animationDelay: '1.5s' } : i === 2 ? { animationDelay: '3s' } : {}}
              >
                <div className="flex items-start gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8b3dff]/25 to-[#24a8ff]/25 text-[#b26bff]">
                    <c.icon size={20} />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-white">{c.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#c9c3e8]/80">{c.text}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
