import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

// Backdrop plane bounds from SkylineAndTrain.jsx (position [0, 2.2, -56], size 108 x 60.75)
const BACKDROP_Z = -56
const BACKDROP_HALF_W = 52.0 // 2m safety margin inside 54m edge
const BACKDROP_MIN_Y = -26.0
const BACKDROP_MAX_Y = 30.2

const SECTION_IDS = ['home', 'about', 'journey', 'projects', 'skills', 'github', 'anime', 'contact']

// Hero & opening crane poses
const HERO_POS = new THREE.Vector3(0.4, 2.35, 6.2)
const HERO_LOOK = new THREE.Vector3(0.0, 2.1, -14.0)
const INTRO_START_POS = new THREE.Vector3(0.85, 3.65, 3.9)
const INTRO_START_LOOK = new THREE.Vector3(0.0, 1.85, -14.0)
const INTRO_DURATION = 2.2

// Section-anchored rooftop camera poses (tightened yaw so backdrop edges stay hidden)
const SECTION_POSES = {
  home: { pos: new THREE.Vector3(0.4, 2.35, 6.2), look: new THREE.Vector3(0.0, 2.1, -14.0), fov: 46 },
  about: { pos: new THREE.Vector3(-1.9, 2.25, 4.4), look: new THREE.Vector3(-2.6, 2.15, -12.0), fov: 46 },
  journey: { pos: new THREE.Vector3(-1.1, 3.05, 2.2), look: new THREE.Vector3(1.2, 2.3, -22.0), fov: 46.5 },
  projects: { pos: new THREE.Vector3(1.9, 2.65, 2.4), look: new THREE.Vector3(0.6, 2.6, -13.0), fov: 45.5 },
  skills: { pos: new THREE.Vector3(-0.6, 3.45, 3.5), look: new THREE.Vector3(0.0, 4.2, -19.0), fov: 46 },
  github: { pos: new THREE.Vector3(3.1, 2.45, 1.2), look: new THREE.Vector3(3.6, 2.35, -13.0), fov: 45.5 },
  anime: { pos: new THREE.Vector3(1.9, 2.65, -0.8), look: new THREE.Vector3(4.2, 2.8, -11.5), fov: 44.5 },
  contact: { pos: new THREE.Vector3(-1.4, 2.95, 4.9), look: new THREE.Vector3(-1.6, 4.1, -14.0), fov: 46 },
}

// Unified inspection camera poses (mutually exclusive)
const INSPECT_POSES = {
  vending: { pos: new THREE.Vector3(4.95, 1.66, -1.75), look: new THREE.Vector3(7.45, 1.12, -6.2), fov: 40 },
  devlab: { pos: new THREE.Vector3(1.32, 3.0, -5.25), look: new THREE.Vector3(1.55, 3.05, -9.85), fov: 38 },
  anime: { pos: new THREE.Vector3(4.62, 2.84, -4.85), look: new THREE.Vector3(5.55, 2.85, -9.25), fov: 38 },
}

// 15-second 9-beat cinematic introductory tour waypoints
export const TOUR_DURATION = 15.0
const TOUR_BEATS = [
  { t: 0.0, label: '01/09 · Wet Rooftop Deck', pos: [-0.8, 0.95, 2.2], look: [0.4, 0.65, -7.5], fov: 44 },
  { t: 1.7, label: '02/09 · Neon Skyline Reveal', pos: [-0.2, 1.85, 4.4], look: [0.1, 2.9, -18.0], fov: 46 },
  { t: 3.4, label: '03/09 · Rooftop Hero', pos: [0.4, 2.35, 6.2], look: [0.0, 2.1, -14.0], fov: 46 },
  { t: 5.1, label: '04/09 · Scout Drone', pos: [-2.1, 3.75, 2.0], look: [-0.9, 3.4, -4.2], fov: 43 },
  { t: 6.9, label: '05/09 · DEV.LAB Billboard', pos: [1.32, 3.05, -5.3], look: [1.55, 3.05, -9.85], fov: 39 },
  { t: 8.6, label: '06/09 · ANIME 129+', pos: [4.62, 2.84, -4.85], look: [5.55, 2.85, -9.25], fov: 39 },
  { t: 10.3, label: '07/09 · Express Metro Flyby', pos: [0.1, 3.25, -12.6], look: [0.0, 2.8, -27.0], fov: 48, trackTrain: true },
  { t: 12.1, label: '08/09 · Vending Dispenser', pos: [4.95, 1.66, -1.75], look: [7.45, 1.12, -6.2], fov: 40 },
  { t: 13.7, label: '09/09 · Neo Delhi Skyline', pos: [-1.1, 3.85, 7.1], look: [0.2, 2.5, -18.0], fov: 48.5 },
  { t: 15.0, label: '09/09 · Neo Delhi Skyline', pos: [0.4, 2.35, 6.2], look: [0.0, 2.1, -14.0], fov: 46 },
]

function easeOutCubic(x) {
  const c = Math.max(0, Math.min(1, x))
  return 1 - Math.pow(1 - c, 3)
}

function easeInOutSine(x) {
  const c = Math.max(0, Math.min(1, x))
  return -(Math.cos(Math.PI * c) - 1) / 2
}

/**
 * Clamp look target so the camera frustum projected onto z = BACKDROP_Z never exposes
 * the left/right/top/bottom edges of cyber-backdrop.jpg across any aspect ratio or viewport.
 */
function clampLookToBackdrop(camPos, lookTarget, fovDeg, aspect) {
  const dz = camPos.z - BACKDROP_Z
  if (dz <= 2) return
  const distToLook = Math.max(0.5, camPos.z - lookTarget.z)
  const scale = dz / distToLook

  const projX = camPos.x + (lookTarget.x - camPos.x) * scale
  const projY = camPos.y + (lookTarget.y - camPos.y) * scale

  const halfFovV = THREE.MathUtils.degToRad(fovDeg * 0.5)
  const halfViewH = Math.tan(halfFovV) * dz * 0.92
  const halfViewW = halfViewH * Math.max(0.55, aspect) * 0.92

  const minX = -BACKDROP_HALF_W + halfViewW
  const maxX = BACKDROP_HALF_W - halfViewW
  const clampedX = minX < maxX ? THREE.MathUtils.clamp(projX, minX, maxX) : 0

  const minY = BACKDROP_MIN_Y + halfViewH
  const maxY = BACKDROP_MAX_Y - halfViewH
  const clampedY = minY < maxY ? THREE.MathUtils.clamp(projY, minY, maxY) : 2.2

  if (clampedX !== projX || clampedY !== projY) {
    lookTarget.x = camPos.x + (clampedX - camPos.x) / scale
    lookTarget.y = camPos.y + (clampedY - camPos.y) / scale
  }
}

export default function CameraRig({
  pointerRef,
  scrollVelRef,
  active,
  activeInspect = null,
  tourActive = false,
  dronePov = false,
  onTourEnd,
  onTourLabel,
  cameraFxRef,
}) {
  const { camera, size } = useThree()

  const basePos = useRef(INTRO_START_POS.clone())
  const baseLook = useRef(INTRO_START_LOOK.clone())
  const currentRoll = useRef(0)
  const currentFov = useRef(46)
  const lastScrollY = useRef(0)
  const prevBaseX = useRef(INTRO_START_POS.x)

  // Opening cinematic crane shot state
  const introElapsed = useRef(0)
  const introCancelled = useRef(false)
  const introDone = useRef(false)

  // Saved camera state before inspect/tour so Exit returns smoothly
  const savedPoseRef = useRef({
    pos: HERO_POS.clone(),
    look: HERO_LOOK.clone(),
    fov: 46,
  })
  const prevInspectRef = useRef(null)
  const prevTourRef = useRef(false)
  const prevDroneRef = useRef(false)
  const tourElapsedRef = useRef(0)
  const lastTourLabelRef = useRef('')

  // Real DOM section anchor offsets (measured with ResizeObserver)
  const anchorsRef = useRef([])
  const tmpPos = useMemo(() => new THREE.Vector3(), [])
  const tmpLook = useMemo(() => new THREE.Vector3(), [])
  const tmpClampedLook = useMemo(() => new THREE.Vector3(), [])

  // Pre-build Catmull-Rom curves for the 15s tour
  const tourCurves = useMemo(() => {
    const posPts = TOUR_BEATS.map((b) => new THREE.Vector3(...b.pos))
    const lookPts = TOUR_BEATS.map((b) => new THREE.Vector3(...b.look))
    return {
      pos: new THREE.CatmullRomCurve3(posPts, false, 'catmullrom', 0.45),
      look: new THREE.CatmullRomCurve3(lookPts, false, 'catmullrom', 0.45),
    }
  }, [])

  // Measure actual DOM section offsets cleanly for responsive layouts
  useEffect(() => {
    const measure = () => {
      const scrollY = window.scrollY || 0
      const list = []
      SECTION_IDS.forEach((id) => {
        const el = document.getElementById(id)
        if (!el) return
        const rect = el.getBoundingClientRect()
        const centerOffset = rect.top + scrollY - window.innerHeight * 0.25
        list.push({ id, y: Math.max(0, centerOffset), pose: SECTION_POSES[id] })
      })
      list.sort((a, b) => a.y - b.y)
      if (list.length > 0) list[0].y = 0
      anchorsRef.current = list
    }

    measure()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    const mainEl = document.querySelector('main')
    if (ro && mainEl) ro.observe(mainEl)
    if (ro) ro.observe(document.body)

    window.addEventListener('resize', measure)
    if (document.fonts?.ready) {
      document.fonts.ready.then(measure).catch(() => {})
    }
    const timer = setTimeout(measure, 800)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('resize', measure)
      ro?.disconnect()
    }
  }, [])

  // Cancel opening crane shot immediately if user starts scrolling or interacting
  useEffect(() => {
    const cancelIntro = () => {
      introCancelled.current = true
    }
    const onScroll = () => {
      if ((window.scrollY || 0) > 6) introCancelled.current = true
    }
    window.addEventListener('wheel', cancelIntro, { passive: true, once: true })
    window.addEventListener('touchstart', cancelIntro, { passive: true, once: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('wheel', cancelIntro)
      window.removeEventListener('touchstart', cancelIntro)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  // Snapshot pose when entering inspect, tour, or drone POV mode
  useEffect(() => {
    const enteringInspect = !prevInspectRef.current && Boolean(activeInspect)
    const enteringTour = !prevTourRef.current && tourActive
    const enteringDrone = !prevDroneRef.current && dronePov

    if (enteringInspect || enteringTour || enteringDrone) {
      introCancelled.current = true
      savedPoseRef.current.pos.copy(basePos.current)
      savedPoseRef.current.look.copy(baseLook.current)
      savedPoseRef.current.fov = currentFov.current
    }
    if (enteringTour) {
      tourElapsedRef.current = 0
      lastTourLabelRef.current = ''
    }
    prevInspectRef.current = activeInspect
    prevTourRef.current = tourActive
    prevDroneRef.current = dronePov
  }, [activeInspect, tourActive, dronePov])

  const sampleSectionPose = (scrollY, outPos, outLook) => {
    const anchors = anchorsRef.current
    if (!anchors || anchors.length === 0) {
      outPos.copy(HERO_POS)
      outLook.copy(HERO_LOOK)
      return 46
    }
    if (scrollY <= anchors[0].y) {
      outPos.copy(anchors[0].pose.pos)
      outLook.copy(anchors[0].pose.look)
      return anchors[0].pose.fov
    }
    for (let i = 0; i < anchors.length - 1; i += 1) {
      const a = anchors[i]
      const b = anchors[i + 1]
      if (scrollY >= a.y && scrollY <= b.y) {
        const span = Math.max(1, b.y - a.y)
        const u = easeInOutSine((scrollY - a.y) / span)
        outPos.lerpVectors(a.pose.pos, b.pose.pos, u)
        outLook.lerpVectors(a.pose.look, b.pose.look, u)
        return THREE.MathUtils.lerp(a.pose.fov, b.pose.fov, u)
      }
    }
    const last = anchors[anchors.length - 1]
    outPos.copy(last.pose.pos)
    outLook.copy(last.pose.look)
    return last.pose.fov
  }

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const rawY = window.scrollY || 0
    const rawVel = (rawY - lastScrollY.current) / Math.max(dt, 0.016)
    lastScrollY.current = rawY

    if (scrollVelRef) {
      scrollVelRef.current = THREE.MathUtils.damp(scrollVelRef.current, rawVel * 0.015, 6, dt)
    }

    const px = active ? (pointerRef?.current?.x || 0) : 0
    const py = active ? (pointerRef?.current?.y || 0) : 0
    const aspect = size.width / Math.max(1, size.height)

    // Subtle handheld breathing drift (dual-sine, calm & organic)
    const breathX = Math.sin(t * 0.42) * 0.022 + Math.sin(t * 0.91 + 1.4) * 0.010
    const breathY = Math.sin(t * 0.56 + 0.7) * 0.030 + Math.cos(t * 1.13) * 0.012
    const breathRoll = Math.sin(t * 0.37 + 2.1) * 0.0028

    let targetFov = 46
    let dampRate = 3.8
    let allowBreathing = true

    if (tourActive) {
      tourElapsedRef.current += dt
      const te = tourElapsedRef.current
      const u = Math.min(1, te / TOUR_DURATION)

      tourCurves.pos.getPointAt(u, tmpPos)
      tourCurves.look.getPointAt(u, tmpLook)

      // Interpolate FOV & beat caption
      let beat = TOUR_BEATS[0]
      let nextBeat = TOUR_BEATS[TOUR_BEATS.length - 1]
      for (let i = 0; i < TOUR_BEATS.length - 1; i += 1) {
        if (te >= TOUR_BEATS[i].t && te <= TOUR_BEATS[i + 1].t) {
          beat = TOUR_BEATS[i]
          nextBeat = TOUR_BEATS[i + 1]
          break
        }
      }
      const localSpan = Math.max(0.01, nextBeat.t - beat.t)
      const lu = easeInOutSine((te - beat.t) / localSpan)
      targetFov = THREE.MathUtils.lerp(beat.fov, nextBeat.fov, lu)

      // Gently track the live moving metro train during beat 05/07
      if (beat.trackTrain && cameraFxRef?.current) {
        const tx = THREE.MathUtils.clamp(cameraFxRef.current.trainMidX || 0, -14, 14)
        tmpLook.x = THREE.MathUtils.lerp(tmpLook.x, tx * 0.45, lu)
      }

      if (cameraFxRef?.current) {
        cameraFxRef.current.tourProgress = u
      }
      if (beat.label !== lastTourLabelRef.current) {
        lastTourLabelRef.current = beat.label
        onTourLabel?.(beat.label)
      }

      dampRate = 4.6
      if (te >= TOUR_DURATION) {
        onTourEnd?.()
      }
    } else if (dronePov && cameraFxRef?.current) {
      // Smooth behind-and-above follow camera tracking actual drone position & spotlight aim
      const fx = cameraFxRef.current
      const dx = fx.droneX ?? -1.15
      const dy = fx.droneY ?? 3.65
      const dz = fx.droneZ ?? -0.4
      const sx = fx.droneSpotX ?? dx
      const sz = fx.droneSpotZ ?? dz - 3.6

      tmpPos.set(dx - Math.sin(fx.droneRotY || 0) * 1.15, Math.min(5.9, dy + 0.92), dz + 2.65)
      tmpLook.set(THREE.MathUtils.lerp(dx, sx, 0.65), Math.max(0.25, dy * 0.35), THREE.MathUtils.lerp(dz - 2.6, sz, 0.62))
      targetFov = 50
      dampRate = 4.2
      allowBreathing = true
    } else if (activeInspect && INSPECT_POSES[activeInspect]) {
      const pose = INSPECT_POSES[activeInspect]
      tmpPos.copy(pose.pos)
      tmpPos.x += px * 0.18
      tmpPos.y -= py * 0.10
      tmpLook.copy(pose.look)
      tmpLook.x += px * 0.08
      tmpLook.y -= py * 0.06
      targetFov = pose.fov
      dampRate = 4.4
      allowBreathing = false
    } else if (!introDone.current && !introCancelled.current && rawY < 4) {
      // Opening 2.2s cinematic crane glide into hero framing
      introElapsed.current += dt
      const k = easeOutCubic(introElapsed.current / INTRO_DURATION)
      tmpPos.lerpVectors(INTRO_START_POS, HERO_POS, k)
      tmpPos.x += px * 0.55 * k
      tmpPos.y -= py * 0.28 * k
      tmpLook.lerpVectors(INTRO_START_LOOK, HERO_LOOK, k)
      tmpLook.x += px * 0.32 * k
      tmpLook.y -= py * 0.18 * k
      targetFov = THREE.MathUtils.lerp(43.5, 46, k)
      dampRate = 7.5
      if (introElapsed.current >= INTRO_DURATION) {
        introDone.current = true
      }
    } else {
      introDone.current = true
      targetFov = sampleSectionPose(rawY, tmpPos, tmpLook)
      // Pointer parallax scaled gently so narrow viewports never clip backdrop edges
      const pScale = aspect < 1 ? 0.38 : 0.62
      tmpPos.x += px * pScale
      tmpPos.y -= py * 0.32
      tmpLook.x += px * 0.38 * pScale
      tmpLook.y -= py * 0.22
    }

    // Damped base camera pose (smooth, zero overshoot)
    prevBaseX.current = basePos.current.x
    basePos.current.x = THREE.MathUtils.damp(basePos.current.x, tmpPos.x, dampRate, dt)
    basePos.current.y = THREE.MathUtils.damp(basePos.current.y, tmpPos.y, dampRate, dt)
    basePos.current.z = THREE.MathUtils.damp(basePos.current.z, tmpPos.z, dampRate, dt)
    baseLook.current.lerp(tmpLook, 1 - Math.exp(-dampRate * 1.15 * dt))

    // Velocity calculations for subtle Dutch roll & speed-warp FOV
    const vx = (basePos.current.x - prevBaseX.current) / Math.max(dt, 0.008)
    const maxRoll = THREE.MathUtils.degToRad(1.2) // ±1.2° max Dutch roll
    const targetRoll = THREE.MathUtils.clamp(-vx * 0.011, -maxRoll, maxRoll) + (allowBreathing ? breathRoll : 0)
    currentRoll.current = THREE.MathUtils.damp(currentRoll.current, targetRoll, 4.5, dt)

    const scrollKick = !activeInspect && !tourActive ? Math.min(Math.abs(scrollVelRef?.current || 0) * 0.26, 2.8) : 0
    const horizKick = Math.min(Math.abs(vx) * 0.32, 1.4)
    const finalTargetFov = Math.min(50.5, targetFov + scrollKick + horizKick)
    currentFov.current = THREE.MathUtils.damp(currentFov.current, finalTargetFov, 4.8, dt)

    // Subtle post-processing pulse fed into existing CinemaVignetteShader (zero extra passes)
    if (cameraFxRef?.current) {
      const fx = cameraFxRef.current
      const targetPulse = Math.min(1, (scrollKick + horizKick) * 0.16)
      fx.pulse = THREE.MathUtils.damp(fx.pulse || 0, targetPulse, 5.2, dt)
      fx.shake = Math.max(0, (fx.shake || 0) - dt * 2.2)
    }

    // Damped train-pass micro-shake impulse (temporary offset only; never mutates basePos)
    const shakeAmp = cameraFxRef?.current?.shake || 0
    const shakeEased = shakeAmp * shakeAmp
    const shakeX = Math.sin(t * 53.0) * 0.028 * shakeEased
    const shakeY = Math.cos(t * 61.0) * 0.036 * shakeEased
    const shakeRoll = Math.sin(t * 47.0) * 0.0028 * shakeEased

    // Apply pose + temporary breathing + micro-shake, then clamp look strictly inside backdrop plate
    camera.position.set(
      basePos.current.x + (allowBreathing ? breathX : 0) + shakeX,
      basePos.current.y + (allowBreathing ? breathY : 0) + shakeY,
      basePos.current.z
    )
    tmpClampedLook.copy(baseLook.current)
    clampLookToBackdrop(camera.position, tmpClampedLook, currentFov.current, aspect)
    camera.lookAt(tmpClampedLook)
    camera.rotation.z += currentRoll.current + shakeRoll

    if (Math.abs(camera.fov - currentFov.current) > 0.02) {
      camera.fov = currentFov.current
      camera.updateProjectionMatrix()
    }
  })

  return null
}
