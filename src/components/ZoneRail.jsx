import { useEffect, useState } from 'react'
import { Compass } from 'lucide-react'
import { ambientAudio } from '../utils/ambientAudio.js'

// Coordinates reflect real configured rooftop poses/props from CameraRig.jsx & RooftopEnvironment.jsx
const SECTORS = [
  { id: 'home', match: ['home'], code: '01', name: 'ROOFTOP DECK', coord: '0.4 / 2.4 / 6.2', bearing: 0 },
  { id: 'about', match: ['about', 'journey'], code: '02', name: 'ACCESS KIOSK', coord: '-1.9 / 2.3 / 4.4', bearing: -24 },
  { id: 'projects', match: ['projects', 'skills'], code: '03', name: 'DEV.LAB', coord: '1.6 / 3.1 / -9.9', bearing: 14 },
  { id: 'anime', match: ['anime'], code: '04', name: 'ANIME CINEMA', coord: '5.6 / 2.9 / -9.3', bearing: 32 },
  { id: 'contact', match: ['github', 'contact'], code: '05', name: 'UPLINK', coord: '-1.4 / 3.0 / 4.9', bearing: -12 },
]

export default function ZoneRail({ onClearOverlay }) {
  const [activeId, setActiveId] = useState('home')

  useEffect(() => {
    const ids = ['home', 'about', 'journey', 'projects', 'skills', 'github', 'anime', 'contact']
    const sections = ids.map((id) => document.getElementById(id)).filter(Boolean)
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveId(entry.target.id)
        })
      },
      { rootMargin: '-40% 0px -55% 0px' }
    )
    sections.forEach((s) => observer.observe(s))
    return () => observer.disconnect()
  }, [])

  const currentSector = SECTORS.find((s) => s.match.includes(activeId)) || SECTORS[0]

  return (
    <>
      {/* Active sector & real coordinate readout anchored cleanly below navbar */}
      <div
        className="pointer-events-none fixed right-4 top-20 z-30 hidden flex-col items-end rounded-xl border border-[#00e5ff]/25 bg-[#06101e]/78 px-2.5 py-1.5 backdrop-blur-md lg:flex"
        aria-live="polite"
      >
        <div className="flex items-center gap-1.5 font-mono text-[9.5px] tracking-[0.16em] text-[#7ceeff] uppercase">
          <Compass
            size={11}
            className="text-[#00e5ff] transition-transform duration-500"
            style={{ transform: `rotate(${currentSector.bearing}deg)` }}
          />
          <span>
            SECTOR {currentSector.code} // {currentSector.name}
          </span>
        </div>
        <span className="mt-0.5 font-mono text-[8.5px] tracking-[0.1em] text-[#d7e5f8]/58">
          X/Y/Z: {currentSector.coord}
        </span>
      </div>

      <aside
        className="fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-end gap-2 lg:flex"
        aria-label="Rooftop sector navigation"
      >

      {/* Vertical thin connecting line + interactive sector nodes */}
      <div className="relative flex flex-col items-end gap-2.5 pr-1">
        <span
          className="pointer-events-none absolute right-[5px] top-1 bottom-1 w-px bg-gradient-to-b from-transparent via-[#00e5ff]/35 to-transparent"
          aria-hidden="true"
        />
        {SECTORS.map((s) => {
          const isActive = currentSector.code === s.code
          return (
            <a
              key={s.id}
              href={`#${s.id}`}
              onClick={() => {
                onClearOverlay?.()
                ambientAudio.playUiClick(isActive ? 500 : 660)
              }}
              className="group relative flex items-center gap-2.5 py-0.5 text-right"
              aria-label={`Jump to Sector ${s.code} ${s.name}`}
            >
              <span
                className={`font-mono text-[9.5px] tracking-[0.18em] transition-all duration-300 ${
                  isActive
                    ? 'translate-x-0 text-[#ffd180] opacity-100'
                    : 'translate-x-1 text-[#d7e5f8]/50 opacity-0 group-hover:translate-x-0 group-hover:opacity-100'
                }`}
              >
                {s.code} {s.name}
              </span>
              <span
                className={`relative z-10 h-[2px] rounded-full transition-all duration-300 ${
                  isActive
                    ? 'w-6 bg-[#00e5ff] shadow-[0_0_10px_#00e5ff]'
                    : 'w-2.5 bg-white/30 group-hover:w-4 group-hover:bg-[#ff20c8]'
                }`}
              />
            </a>
          )
        })}
      </div>
    </aside>
    </>
  )
}
