import { lazy, Suspense } from 'react'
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
import CosmicBackground from './components/CosmicBackground.jsx'
import useSmoothScroll from './hooks/useSmoothScroll.js'
import { useQualityTier, usePrefersReducedMotion } from './hooks/useEnvironment.js'
import { useSmoothPointerRef } from './hooks/useSmoothPointer.js'

const HeroScene = lazy(() => import('./components/three/HeroScene.jsx'))

function SceneFallback() {
  return (
    <div className="absolute inset-0" aria-hidden="true">
      <div
        className="absolute right-[8%] top-1/2 h-[420px] w-[420px] -translate-y-1/2 rounded-full opacity-40 blur-[90px]"
        style={{ background: 'radial-gradient(circle, #8b3dff 0%, #24a8ff 60%, transparent 80%)' }}
      />
    </div>
  )
}

export default function App() {
  const reduced = usePrefersReducedMotion()
  const tier = useQualityTier()
  const pointerRef = useSmoothPointerRef(!reduced)
  useSmoothScroll()

  const show3D = tier !== 'low'

  return (
    <div className="relative min-h-screen bg-[#050509] text-white">
      <CosmicBackground />

      <CustomCursor />
      <Navbar />

      <main className="relative">
        <div className="relative min-h-screen">
          {/* Hero 3D scene — only on mid/high tiers, lazily loaded */}
          <div className="absolute inset-0 md:left-auto md:right-0 md:w-[58%]" aria-hidden="true">
            {show3D ? (
              <Suspense fallback={<SceneFallback />}>
                <HeroScene pointerRef={pointerRef} />
              </Suspense>
            ) : (
              <SceneFallback />
            )}
          </div>
          <Hero />
        </div>
        <About />
        <Journey />
        <Projects />
        <Skills />
        <GitHubSection />
        <AnimeUniverse />
        <Contact />
      </main>

      <Footer />
    </div>
  )
}
