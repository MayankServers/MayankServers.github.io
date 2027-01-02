import { useEffect, useState } from 'react'
import { ambientAudio } from '../utils/ambientAudio.js'

const ZONES = [
  { id: 'home', code: '01', label: 'ROOF' },
  { id: 'about', code: '02', label: 'ABOUT' },
  { id: 'journey', code: '03', label: 'MAP' },
  { id: 'projects', code: '04', label: 'LAB' },
  { id: 'skills', code: '05', label: 'STACK' },
  { id: 'github', code: '06', label: 'SKYLINE' },
  { id: 'anime', code: '07', label: 'CINEMA' },
  { id: 'contact', code: '08', label: 'TOWER' },
]

export default function ZoneRail({ onClearOverlay }) {
  const [active, setActive] = useState('home')

  useEffect(() => {
    const sections = ZONES.map((z) => document.getElementById(z.id)).filter(Boolean)
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.id)
        })
      },
      { rootMargin: '-40% 0px -55% 0px' }
    )
    sections.forEach((s) => observer.observe(s))
    return () => observer.disconnect()
  }, [])

  return (
    <aside
      className="fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-end gap-2 lg:flex"
      aria-label="Rooftop zone navigation"
    >
      {ZONES.map((z) => {
        const isActive = active === z.id
        return (
          <a
            key={z.id}
            href={`#${z.id}`}
            onClick={() => {
              onClearOverlay?.()
              ambientAudio.playUiClick(isActive ? 500 : 660)
            }}
            className="group flex items-center gap-2.5 py-0.5 text-right"
          >
            <span
              className={`font-mono text-[10px] tracking-[0.2em] transition-all duration-300 ${
                isActive
                  ? 'translate-x-0 text-[#ffd180] opacity-100'
                  : 'translate-x-1 text-[#d7e5f8]/50 opacity-0 group-hover:translate-x-0 group-hover:opacity-100'
              }`}
            >
              {z.code} {z.label}
            </span>
            <span
              className={`h-[2px] rounded-full transition-all duration-300 ${
                isActive
                  ? 'w-6 bg-[#ff7a59] shadow-[0_0_10px_#ff7a59]'
                  : 'w-2.5 bg-white/30 group-hover:w-4 group-hover:bg-[#67d5ff]'
              }`}
            />
          </a>
        )
      })}
    </aside>
  )
}
