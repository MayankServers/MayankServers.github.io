import { motion } from 'framer-motion'
import { Flag, Server, Lock, Globe } from 'lucide-react'

// Real milestones drawn from the projects on the original site.
const milestones = [
  {
    icon: Flag,
    year: '2023',
    title: 'First hosting platforms',
    text: 'Launched Mayank Servers, Light Hosting, and Aorzo Hosting — hands-on experience running real hosting platforms and managing servers for users.',
    tags: ['Web Hosting', 'Server Management'],
  },
  {
    icon: Globe,
    year: '2024',
    title: 'iShort URL Shortener',
    text: 'Built and operated a URL shortening service providing quick, easy link shortening. Later sunset as focus shifted to developer tooling.',
    tags: ['Web Service'],
  },
  {
    icon: Server,
    year: '2024',
    title: 'Free Subdomain Registry',
    text: 'Opened a free subdomain registry so anyone can register and manage their own subdomains, built for scalability and a smooth user experience.',
    tags: ['Python', 'JavaScript'],
    current: true,
  },
  {
    icon: Lock,
    year: 'Now',
    title: 'SSL Generator',
    text: 'Automated SSL certificate issuance and lifecycle management with Next.js, Prisma, ACME DNS-01, and Cloudflare DNS automation.',
    tags: ['Next.js', 'Cloudflare', 'SSL/TLS'],
    current: true,
  },
]

export default function Journey() {
  return (
    <section id="journey" className="relative px-6 py-28">
      <div className="mx-auto max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.8 }}
          className="text-center"
        >
          <p className="text-sm tracking-[0.3em] text-[#24a8ff] uppercase">02 · Journey</p>
          <h2 className="font-display mt-3 text-4xl font-bold sm:text-5xl">
            The road <span className="gradient-text">so far</span>
          </h2>
        </motion.div>

        <div className="relative mt-14">
          {/* Timeline spine */}
          <div
            className="absolute left-[19px] top-0 h-full w-px md:left-1/2"
            style={{ background: 'linear-gradient(180deg, rgba(139,61,255,0.5), rgba(36,168,255,0.25), transparent)' }}
            aria-hidden="true"
          />

          <div className="flex flex-col gap-10">
            {milestones.map((m, i) => {
              const left = i % 2 === 0
              return (
                <motion.div
                  key={m.title}
                  initial={{ opacity: 0, y: 36 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-60px' }}
                  transition={{ duration: 0.8, delay: 0.1 }}
                  className={`relative flex md:w-1/2 ${left ? 'md:pr-12' : 'md:ml-auto md:pl-12'} pl-12 md:pl-0 ${left ? '' : 'md:pl-12'}`}
                >
                  {/* Node */}
                  <span
                    className={`absolute top-6 flex h-10 w-10 items-center justify-center rounded-xl border border-[#8b3dff]/40 bg-[#12101f] text-[#b26bff] shadow-[0_0_18px_rgba(139,61,255,0.3)] left-2.5 md:${left ? '-right-5 left-auto' : '-left-5'}`}
                  >
                    <m.icon size={17} />
                  </span>

                  <div className="glass glow-border w-full rounded-2xl p-6">
                    <div className="flex items-center gap-3">
                      <span className="font-display text-sm font-bold tracking-widest text-[#24a8ff]">{m.year}</span>
                      {m.current && (
                        <span className="flex items-center gap-1.5 rounded-full bg-[#4ade80]/10 px-2.5 py-0.5 text-[10px] text-[#4ade80]">
                          <span className="status-dot h-1.5 w-1.5 rounded-full bg-[#4ade80]" />
                          Active
                        </span>
                      )}
                    </div>
                    <h3 className="font-display mt-2 text-lg font-semibold text-white">{m.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#c9c3e8]/80">{m.text}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {m.tags.map((t) => (
                        <span key={t} className="rounded-full border border-[#8b3dff]/25 bg-[#8b3dff]/8 px-2.5 py-0.5 text-[11px] text-[#c9c3e8]/85">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
