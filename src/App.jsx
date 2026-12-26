import { lazy, Suspense, useRef, useState, useEffect } from 'react'
import Navbar from './components/Navbar.jsx'
import Hero from './components/Hero.jsx'
import About from './components/About.jsx'
import Projects from './components/Projects.jsx'
import Skills from './components/Skills.jsx'
import Contact from './components/Contact.jsx'
import Footer from './components/Footer.jsx'
import CustomCursor from './components/CustomCursor.jsx'
import useSmoothScroll from './hooks/useSmoothScroll.js'
import { useWebGLAvailable, usePrefersReducedMotion } from './hooks/useEnvironment.js'
import { useSmoothPointer } from './hooks/useSmoothPointer.js'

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
  const webgl = useWebGLAvailable()
  const pointer = useSmoothPointer(!reduced)
  useSmoothScroll()

  return (
    <div className="relative min-h-screen bg-[#050509] text-white">
      {/* Global starfield backdrop for sections below the hero */}
      <div
        className="pointer-events-none fixed inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(ellipse 80% 50% at 70% 10%, rgba(139,61,255,0.09), transparent 60%), radial-gradient(ellipse 60% 45% at 20% 85%, rgba(36,168,255,0.07), transparent 60%)',
        }}
        aria-hidden="true"
      />

      <CustomCursor />
      <Navbar />

      <main className="relative">
        <div className="relative min-h-screen">
          {/* Hero 3D scene: fixed on desktop, absolutely placed behind hero */}
          <div className="absolute inset-0 md:left-auto md:right-0 md:w-[58%]" aria-hidden="true">
            {webgl && !reduced ? (
              <Suspense fallback={<SceneFallback />}>
                <HeroScene pointer={pointer} />
              </Suspense>
            ) : (
              <SceneFallback />
            )}
          </div>
          <Hero />
        </div>
        <About />
        <Projects />
        <Skills />
        <Contact />
      </main>

      <Footer />
    </div>
  )
}
