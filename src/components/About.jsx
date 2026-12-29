import { motion } from 'framer-motion'
import { Code2, Rocket, Tv } from 'lucide-react'
import { profile } from '../data/content.js'

const fadeUp = {
  hidden: { opacity: 0, y: 36 },
  show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] } },
}

const cards = [
  {
    icon: Code2,
    title: 'Full Stack Development',
    text: 'Building web applications end to end, from Python backends to modern JavaScript frontends.',
    accent: '#ff7a59',
  },
  {
    icon: Rocket,
    title: 'Hosting & Infrastructure',
    text: 'Hands-on experience running hosting platforms, domain registry services, and SSL automation.',
    accent: '#ffd180',
  },
  {
    icon: Tv,
    title: 'Anime Enthusiast',
    text: `Off the clock you'll find me watching anime — ${profile.anime.length}+ series and counting.`,
    accent: '#67d5ff',
  },
]

export default function About() {
  return (
    <section id="about" className="relative px-6 py-28">
      <div className="mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.75 }}
        >
          <p className="font-mono text-xs tracking-[0.28em] text-[#67d5ff] uppercase">02 · About</p>
          <h2 className="font-display mt-3 text-4xl font-bold text-white sm:text-5xl">
            Behind the <span className="text-[#ffd180]">code</span>
          </h2>
        </motion.div>

        <div className="mt-12 grid gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            <div className="dusk-panel hud-corners ambient-glint relative overflow-hidden rounded-3xl p-7 sm:p-8">
              {profile.about.map((para, i) => (
                <motion.p
                  key={i}
                  variants={fadeUp}
                  initial="hidden"
                  whileInView="show"
                  viewport={{ once: true, margin: '-60px' }}
                  className={`leading-relaxed text-[#e2eaf7]/90 ${i > 0 ? 'mt-5' : ''}`}
                >
                  {para}
                </motion.p>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3.5">
              {profile.stats.map((s, i) => (
                <motion.div
                  key={s.label}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.65, delay: i * 0.1 }}
                  className="dusk-panel glow-border rounded-2xl p-5 text-center"
                >
                  <p className="font-display text-3xl font-bold text-[#ff8e6e]">{s.value}</p>
                  <p className="mt-1 text-xs text-[#d7e5f8]/70">{s.label}</p>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="relative flex flex-col justify-center gap-4">
            {cards.map((c, i) => (
              <motion.div
                key={c.title}
                initial={{ opacity: 0, x: 32 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.75, delay: i * 0.12 }}
                className={`dusk-panel glow-border holo-sweep rounded-2xl p-6 ${
                  i === 1 ? 'float-slow md:ml-8' : i === 2 ? 'md:mr-6' : ''
                }`}
                style={i === 1 ? { animationDelay: '1.4s' } : {}}
              >
                <div className="flex items-start gap-4">
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                    style={{ background: `${c.accent}1f`, color: c.accent }}
                  >
                    <c.icon size={20} />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-white">{c.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#d7e5f8]/80">{c.text}</p>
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
