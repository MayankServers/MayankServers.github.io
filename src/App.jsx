import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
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
import BillboardInspectOverlay from './components/BillboardInspectOverlay.jsx'
import DroneHudOverlay from './components/DroneHudOverlay.jsx'
import useSmoothScroll from './hooks/useSmoothScroll.js'
import { usePrefersReducedMotion, useQualityTier } from './hooks/useEnvironment.js'
import { useSmoothPointerRef } from './hooks/useSmoothPointer.js'
import { ambientAudio } from './utils/ambientAudio.js'
import { WEATHER_MODES } from './utils/istTime.js'

const ShinkaiScene = lazy(() => import('./components/shinkai/ShinkaiScene.jsx'))
const WEATHER_ORDER = WEATHER_MODES
const QUALITY_KEY = 'rooftop-quality-mode'
const UNLOCKED_KEY = 'rooftop-unlocked-cmds-v1'

function readInitialQuality(tier) {
  try {
    const saved = localStorage.getItem(QUALITY_KEY)
    if (saved === 'high' || saved === 'medium') return saved
  } catch {
    // ignore storage restrictions
  }
  return tier === 'high' ? 'high' : 'medium'
}

function readUnlockedCommands() {
  try {
    const parsed = JSON.parse(localStorage.getItem(UNLOCKED_KEY) || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function ShinkaiFallback({ weather = 'dusk' }) {
  const grad =
    weather === 'storm'
      ? 'linear-gradient(180deg, #050b12 0%, #0d1624 45%, #192232 78%, #071018 100%)'
      : weather === 'drizzle'
        ? 'linear-gradient(180deg, #071018 0%, #121f36 48%, #34344c 76%, #0b1420 100%)'
        : 'linear-gradient(180deg, #071018 0%, #14223d 46%, #593944 68%, #b8664e 79%, #0c1421 100%)'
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
  const hwTier = useQualityTier()
  const pointerRef = useSmoothPointerRef(!reduced)
  const [weather, setWeather] = useState('dusk')
  const [quality, setQuality] = useState(() => readInitialQuality(hwTier))
  const [terminalOpen, setTerminalOpen] = useState(false)
  const [activeInspect, setActiveInspect] = useState(null) // null | 'vending' | 'devlab' | 'anime'
  const [tourActive, setTourActive] = useState(false)
  const [dronePov, setDronePov] = useState(false)
  const [tourLabel, setTourLabel] = useState('')
  const [soundOn, setSoundOn] = useState(false)
  const [dispenseEvent, setDispenseEvent] = useState(null)
  const [drinkEffectEvent, setDrinkEffectEvent] = useState(null)
  const [activeDiscovery, setActiveDiscovery] = useState(null)
  const [unlockedCommands, setUnlockedCommands] = useState(() => readUnlockedCommands())
  const [pendingCommand, setPendingCommand] = useState(null)
  const seqRef = useRef(0)

  // Shared zero-re-render ref bridging Three.js telemetry & HUD polling
  const telemetryRef = useRef({
    shake: 0,
    pulse: 0,
    trainLeadX: -20,
    trainMidX: -36,
    tourProgress: 0,
    droneX: -1.15,
    droneY: 3.65,
    droneZ: -0.4,
    droneRotY: 0,
    droneRotZ: 0,
    droneAlt: 3.65,
    droneSpeed: 0,
    droneSpotX: -1.15,
    droneSpotY: 0,
    droneSpotZ: -2.5,
    drinkEffect: { id: null, timer: 0, duration: 9.0 },
    stormLightningPulse: 0,
  })
  useSmoothScroll()

  const unlockCommand = useCallback((cmd) => {
    if (!cmd) return
    setUnlockedCommands((prev) => {
      if (prev.includes(cmd)) return prev
      const next = [...prev, cmd]
      try {
        localStorage.setItem(UNLOCKED_KEY, JSON.stringify(next))
      } catch {
        // ignore storage restrictions
      }
      return next
    })
  }, [])

  const triggerDispense3D = useCallback((payload) => {
    seqRef.current += 1
    setDispenseEvent({ ...payload, seq: seqRef.current })
  }, [])

  const triggerDrinkEffect = useCallback((id) => {
    seqRef.current += 1
    setDrinkEffectEvent({ id, seq: seqRef.current })
  }, [])

  const runTerminalCommand = useCallback((cmd) => {
    setActiveDiscovery(null)
    setActiveInspect(null)
    setTourActive(false)
    setDronePov(false)
    setPendingCommand(cmd)
    setTerminalOpen(true)
  }, [])

  const clearOverlay = useCallback(() => {
    setActiveInspect(null)
    setTourActive(false)
    setDronePov(false)
    setActiveDiscovery(null)
  }, [])

  const openInspect = useCallback((id, toggle = false) => {
    setTourActive(false)
    setDronePov(false)
    setTerminalOpen(false)
    setActiveDiscovery(null)
    setActiveInspect((prev) => (toggle && prev === id ? null : id))
  }, [])

  const toggleTour = useCallback(() => {
    setTourActive((prev) => {
      const next = !prev
      if (next) {
        setActiveInspect(null)
        setDronePov(false)
        setTerminalOpen(false)
        setActiveDiscovery(null)
        setTourLabel('01/07 · Rooftop Hero')
      }
      return next
    })
  }, [])

  const toggleDronePov = useCallback(() => {
    setDronePov((prev) => {
      const next = !prev
      ambientAudio.playDroneToggle(next)
      if (next) {
        setActiveInspect(null)
        setTourActive(false)
        setTerminalOpen(false)
      }
      return next
    })
  }, [])

  const stopTour = useCallback(() => {
    setTourActive(false)
  }, [])

  const navigateToSection = useCallback((hash) => {
    setActiveInspect(null)
    setTourActive(false)
    setDronePov(false)
    const target = document.querySelector(hash)
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else {
      window.location.hash = hash
    }
  }, [])

  const handleSetQuality = useCallback((next) => {
    setQuality(next)
    try {
      localStorage.setItem(QUALITY_KEY, next)
    } catch {
      // ignore
    }
  }, [])

  const toggleQuality = useCallback(() => {
    setQuality((prev) => {
      const next = prev === 'high' ? 'medium' : 'high'
      try {
        localStorage.setItem(QUALITY_KEY, next)
      } catch {
        // ignore
      }
      return next
    })
  }, [])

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

  // Sync subtle procedural drone rotor hum with Drone POV & mute state
  useEffect(() => {
    ambientAudio.setDroneHum(dronePov && soundOn)
  }, [dronePov, soundOn])

  // Stop cinematic tour automatically if user scrolls or touches manually
  useEffect(() => {
    if (!tourActive) return undefined
    const cancelOnManualInput = () => {
      setTourActive(false)
    }
    window.addEventListener('wheel', cancelOnManualInput, { passive: true, once: true })
    window.addEventListener('touchstart', cancelOnManualInput, { passive: true, once: true })
    return () => {
      window.removeEventListener('wheel', cancelOnManualInput)
      window.removeEventListener('touchstart', cancelOnManualInput)
    }
  }, [tourActive])

  // Unified keyboard shortcuts: Ctrl+K / ` terminal, C drone POV, E vending, T tour, Esc exit mode
  useEffect(() => {
    const onKey = (e) => {
      const tag = document.activeElement?.tagName
      const inField = tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        clearOverlay()
        setTerminalOpen((v) => !v)
      } else if (e.key === '`' && !inField) {
        e.preventDefault()
        clearOverlay()
        setTerminalOpen((v) => !v)
      } else if (!inField && !terminalOpen && e.key.toLowerCase() === 'c' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        toggleDronePov()
      } else if (!inField && !terminalOpen && e.key.toLowerCase() === 'e' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        ambientAudio.playUiClick(520)
        openInspect('vending', true)
      } else if (!inField && !terminalOpen && e.key.toLowerCase() === 't' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        ambientAudio.playUiClick(640)
        toggleTour()
      } else if (e.key === 'Escape' && !terminalOpen && (activeInspect || tourActive || dronePov || activeDiscovery)) {
        ambientAudio.playUiClick(460)
        clearOverlay()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [terminalOpen, activeInspect, tourActive, dronePov, activeDiscovery, openInspect, toggleTour, toggleDronePov, clearOverlay])

  const vendingOpen = activeInspect === 'vending'
  const overlayBusy = Boolean(activeInspect) || tourActive || dronePov

  return (
    <div className="relative isolate min-h-screen text-[#f4f7fb]">
      <Suspense fallback={<ShinkaiFallback weather={weather} />}>
        <ShinkaiScene
          pointerRef={pointerRef}
          weather={weather}
          quality={quality}
          activeInspect={activeInspect}
          onInspectVending={() => openInspect('vending', false)}
          onInspectBillboard={(id) => openInspect(id, true)}
          tourActive={tourActive}
          onTourEnd={stopTour}
          onTourLabel={setTourLabel}
          dronePov={dronePov}
          telemetryRef={telemetryRef}
          dispenseEvent={dispenseEvent}
          onCollectCan={() => ambientAudio.playUiClick(780)}
          onSelectDiscovery={(item) => {
            unlockCommand(item.command)
            setActiveDiscovery(item)
          }}
          drinkEffectEvent={drinkEffectEvent}
        />
      </Suspense>

      <LensRaindrops weather={weather} />
      <CustomCursor />
      <ZoneRail onClearOverlay={clearOverlay} />

      <Navbar
        weather={weather}
        onCycleWeather={cycleWeather}
        quality={quality}
        onToggleQuality={toggleQuality}
        onOpenTerminal={() => {
          clearOverlay()
          setTerminalOpen(true)
        }}
        soundOn={soundOn}
        onToggleSound={handleToggleSound}
        tourActive={tourActive}
        onToggleTour={toggleTour}
        dronePov={dronePov}
        onToggleDronePov={toggleDronePov}
        onClearOverlay={clearOverlay}
      />

      <main className="relative z-10">
        <Hero
          onOpenTerminal={() => {
            clearOverlay()
            setTerminalOpen(true)
          }}
          inspectBusy={overlayBusy}
          tourActive={tourActive}
          onToggleTour={toggleTour}
          onInspectBillboard={(id) => openInspect(id, false)}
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

      <DroneHudOverlay
        dronePov={dronePov}
        onExitDronePov={() => setDronePov(false)}
        telemetryRef={telemetryRef}
        activeDiscovery={activeDiscovery}
        onCloseDiscovery={() => setActiveDiscovery(null)}
        onRunDiscoveryCommand={runTerminalCommand}
      />

      <BillboardInspectOverlay
        activeInspect={activeInspect}
        onClose={() => setActiveInspect(null)}
        onNavigate={navigateToSection}
        tourActive={tourActive}
        tourLabel={tourLabel}
        onStopTour={stopTour}
      />

      <VendingMachine
        open={vendingOpen}
        hideTrigger={activeInspect === 'devlab' || activeInspect === 'anime' || tourActive || dronePov}
        onToggle={() => openInspect('vending', true)}
        onClose={() => setActiveInspect(null)}
        weather={weather}
        onCycleWeather={cycleWeather}
        onOpenTerminal={() => {
          clearOverlay()
          setTerminalOpen(true)
        }}
        onRunCommand={runTerminalCommand}
        onDispense3D={triggerDispense3D}
        onDrinkEffect={triggerDrinkEffect}
        onUnlockCommand={unlockCommand}
        soundOn={soundOn}
        onToggleSound={handleToggleSound}
      />

      <RooftopTerminal
        open={terminalOpen}
        onClose={() => setTerminalOpen(false)}
        weather={weather}
        onSetWeather={setWeather}
        quality={quality}
        onSetQuality={handleSetQuality}
        soundOn={soundOn}
        onToggleSound={handleToggleSound}
        dronePov={dronePov}
        onToggleDronePov={toggleDronePov}
        onDrinkEffect={triggerDrinkEffect}
        unlockedCommands={unlockedCommands}
        pendingCommand={pendingCommand}
        onClearPendingCommand={() => setPendingCommand(null)}
      />
    </div>
  )
}
