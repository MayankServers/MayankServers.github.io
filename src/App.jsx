import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import Navbar from './components/Navbar.jsx'
import Hero from './components/Hero.jsx'
import About from './components/About.jsx'
import Journey from './components/Journey.jsx'
import Projects from './components/Projects.jsx'
import Skills from './components/Skills.jsx'
import GitHubSection from './components/GitHubSection.jsx'
import AnimeUniverse from './components/AnimeUniverse.jsx'
import Contact from './components/Contact.jsx'
import Footer from './components/Footer.jsx'
import CustomCursor from './components/CustomCursor.jsx'
import ZoneRail from './components/ZoneRail.jsx'
import LensRaindrops from './components/LensRaindrops.jsx'
import RooftopTerminal from './components/RooftopTerminal.jsx'
import VendingMachine from './components/VendingMachine.jsx'
import useSmoothScroll from './hooks/useSmoothScroll.js'
import { usePrefersReducedMotion } from './hooks/useEnvironment.js'
import { useSmoothPointerRef } from './hooks/useSmoothPointer.js'
import { ambientAudio } from './utils/ambientAudio.js'

const ShinkaiScene = lazy(() => import('./components/shinkai/ShinkaiScene.jsx'))
const WEATHER_ORDER = ['dusk', 'drizzle', 'storm']

function ShinkaiFallback({ weather = 'dusk' }) {
  const grad =
    weather === 'storm'
      ? 'linear-gradient(180deg, #0a101b 0%, #151f33 45%, #2e2a3b 78%, #101724 100%)'
      : weather === 'drizzle'
        ? 'linear-gradient(180deg, #101a2e 0%, #202d48 48%, #5e4c63 76%, #162033 100%)'
        : 'linear-gradient(180deg, #101a2e 0%, #233152 46%, #8e5259 68%, #e88462 79%, #182339 100%)'
  return (
    <div
      className="fixed inset-0 z-0 transition-all duration-1000"
      style={{ background: grad }}
      aria-hidden="true"
    />
  )
}

export default function App() {
  const reduced = usePrefersReducedMotion()
  const pointerRef = useSmoothPointerRef(!reduced)
  const [weather, setWeather] = useState('dusk')
  const [terminalOpen, setTerminalOpen] = useState(false)
  const [soundOn, setSoundOn] = useState(false)
  useSmoothScroll()

  const cycleWeather = useCallback(() => {
    let next = 'dusk'
    setWeather((prev) => {
      next = WEATHER_ORDER[(WEATHER_ORDER.indexOf(prev) + 1) % WEATHER_ORDER.length]
      return next
    })
    return next
  }, [])

  const handleToggleSound = useCallback(async (desired) => {
    const target = typeof desired === 'boolean' ? desired : !soundOn
    const active = await ambientAudio.setEnabled(target)
    setSoundOn(active)
    return active
  }, [soundOn])

  useEffect(() => {
    ambientAudio.setWeather(weather)
  }, [weather])

  // Keyboard shortcut: Ctrl+K or backtick (`) opens the rooftop terminal
  useEffect(() => {
    const onKey = (e) => {
      const tag = document.activeElement?.tagName
      const inField = tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setTerminalOpen((v) => !v)
      } else if (e.key === '`' && !inField) {
        e.preventDefault()
        setTerminalOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="relative isolate min-h-screen text-[#f4f7fb]">
      <Suspense fallback={<ShinkaiFallback weather={weather} />}>
        <ShinkaiScene pointerRef={pointerRef} weather={weather} />
      </Suspense>

      <LensRaindrops weather={weather} />
      <CustomCursor />
      <ZoneRail />

      <Navbar
        weather={weather}
        onCycleWeather={cycleWeather}
        onOpenTerminal={() => setTerminalOpen(true)}
        soundOn={soundOn}
        onToggleSound={handleToggleSound}
      />

      <main className="relative z-10">
        <Hero
          weather={weather}
          onOpenTerminal={() => setTerminalOpen(true)}
          onCycleWeather={cycleWeather}
        />
        <About />
        <Journey />
        <Projects />
        <Skills />
        <GitHubSection />
        <AnimeUniverse />
        <Contact />
      </main>

      <Footer />

      <VendingMachine
        weather={weather}
        onCycleWeather={cycleWeather}
        onOpenTerminal={() => setTerminalOpen(true)}
        soundOn={soundOn}
        onToggleSound={handleToggleSound}
      />

      <RooftopTerminal
        open={terminalOpen}
        onClose={() => setTerminalOpen(false)}
        weather={weather}
        onSetWeather={setWeather}
        soundOn={soundOn}
        onToggleSound={handleToggleSound}
      />
    </div>
  )
}
