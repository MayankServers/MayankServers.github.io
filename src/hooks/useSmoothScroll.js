import { useEffect } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { usePrefersReducedMotion } from '../hooks/useEnvironment.js'

gsap.registerPlugin(ScrollTrigger)

export default function useSmoothScroll() {
  const reduced = usePrefersReducedMotion()

  useEffect(() => {
    if (reduced) return undefined
    const lenis = new Lenis({
      lerp: 0.09,
      wheelMultiplier: 1,
      prevent: (node) => {
        let el = node
        while (el && el !== document.body && el !== document.documentElement) {
          if (el.hasAttribute?.('data-lenis-prevent')) return true
          if (el.getAttribute?.('role') === 'dialog') return true
          const style = window.getComputedStyle(el)
          const oy = style?.overflowY
          if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 2) {
            return true
          }
          el = el.parentElement
        }
        return false
      },
    })
    lenis.on('scroll', ScrollTrigger.update)

    const raf = (time) => lenis.raf(time * 1000)
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)

    // Anchor links through Lenis
    const onClick = (e) => {
      const anchor = e.target.closest('a[href^="#"]')
      if (!anchor) return
      const target = document.querySelector(anchor.getAttribute('href'))
      if (!target) return
      e.preventDefault()
      lenis.scrollTo(target, { offset: -80 })
    }
    document.addEventListener('click', onClick)

    return () => {
      document.removeEventListener('click', onClick)
      gsap.ticker.remove(raf)
      lenis.destroy()
    }
  }, [reduced])

  // Section heading parallax drift
  useEffect(() => {
    if (reduced) return undefined
    const ctx = gsap.context(() => {
      gsap.utils.toArray('section > div > div:first-child').forEach((el) => {
        gsap.fromTo(
          el,
          { y: 30 },
          {
            y: -20,
            ease: 'none',
            scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 1 },
          }
        )
      })
    })
    return () => ctx.revert()
  }, [reduced])
}
