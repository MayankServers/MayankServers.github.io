import { useEffect, useState } from 'react'
import { Github, Mail, MessageCircle, Menu, X } from 'lucide-react'
import { profile, navLinks } from '../data/content.js'

// Navbar route map — Journey / GitHub / Anime added in refinement pass
const allLinks = (() => {
  const withNew = [...navLinks]
  const aboutIdx = withNew.findIndex((l) => l.href === '#about')
  withNew.splice(aboutIdx + 1, 0, { label: 'Journey', href: '#journey' })
  const projectsIdx = withNew.findIndex((l) => l.href === '#projects')
  withNew.splice(projectsIdx + 1, 0, { label: 'GitHub', href: '#github' })
  withNew.push({ label: 'Anime', href: '#anime' })
  return withNew
})()

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('home')

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const sections = allLinks
      .map((l) => document.querySelector(l.href))
      .filter(Boolean)
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.id)
        })
      },
      { rootMargin: '-40% 0px -55% 0px' }
    )
    sections.forEach((s) => observer.observe(s))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  return (
    <header
      className={`fixed top-4 left-1/2 z-50 w-[min(94%,72rem)] -translate-x-1/2 rounded-2xl transition-all duration-500 ${
        scrolled ? 'glass shadow-[0_8px_40px_rgba(139,61,255,0.15)]' : 'bg-transparent border border-transparent'
      }`}
    >
      <nav className="flex items-center justify-between px-5 py-3" aria-label="Main navigation">
        <a href="#home" className="flex items-center gap-3" onClick={() => setOpen(false)}>
          <span className="glow-border relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#8b3dff] to-[#24a8ff] font-display text-lg font-bold text-white shadow-[0_0_18px_rgba(139,61,255,0.5)]">
            M
          </span>
          <span className="font-display text-lg font-semibold tracking-wide text-white">
            {profile.shortName}
          </span>
        </a>

        <ul className="hidden items-center gap-1 md:flex">
          {allLinks.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className={`relative rounded-lg px-4 py-2 text-sm transition-colors duration-300 ${
                  active === l.href.slice(1) ? 'text-white' : 'text-[#c9c3e8]/70 hover:text-white'
                }`}
              >
                {l.label}
                <span
                  className={`absolute inset-x-4 -bottom-0.5 h-px bg-gradient-to-r from-[#8b3dff] to-[#24a8ff] transition-all duration-300 ${
                    active === l.href.slice(1) ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <a
            href={profile.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub profile"
            className="rounded-lg p-2 text-[#c9c3e8]/80 transition-all hover:bg-white/5 hover:text-white hover:shadow-[0_0_16px_rgba(139,61,255,0.35)]"
          >
            <Github size={19} />
          </a>
          <a
            href={`mailto:${profile.email}`}
            aria-label="Email Mayank"
            className="hidden rounded-lg p-2 text-[#c9c3e8]/80 transition-all hover:bg-white/5 hover:text-white hover:shadow-[0_0_16px_rgba(36,168,255,0.35)] sm:block"
          >
            <Mail size={19} />
          </a>
          <button
            className="rounded-lg p-2 text-[#c9c3e8] md:hidden"
            onClick={() => setOpen(!open)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      <div
        className={`glass absolute inset-x-4 top-full mt-2 max-h-[80vh] overflow-x-hidden overflow-y-auto rounded-2xl transition-all duration-400 md:hidden ${
          open ? 'opacity-100' : 'pointer-events-none max-h-0 opacity-0'
        }`}
      >
        <ul className="flex flex-col gap-1 p-4">
          {allLinks.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                onClick={() => setOpen(false)}
                className={`block rounded-lg px-4 py-3 text-sm transition-colors ${
                  active === l.href.slice(1) ? 'bg-white/5 text-white' : 'text-[#c9c3e8]/80'
                }`}
              >
                {l.label}
              </a>
            </li>
          ))}
          <li className="mt-2 flex items-center gap-3 border-t border-white/10 pt-3 px-4">
            <a href={profile.github} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-[#c9c3e8]">
              <Github size={17} /> GitHub
            </a>
            <a href={profile.discordUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-[#c9c3e8]">
              <MessageCircle size={17} /> Discord
            </a>
          </li>
        </ul>
      </div>
    </header>
  )
}
