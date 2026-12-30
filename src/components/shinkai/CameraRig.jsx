import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

export default function CameraRig({ pointerRef, scrollVelRef, active }) {
  const { camera } = useThree()
  const smoothProgress = useRef(0)
  const lastScrollY = useRef(0)
  const currentLook = useRef(new THREE.Vector3(0, 2.2, -14))

  const { posCurve, lookCurve } = useMemo(() => {
    const pos = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.4, 2.35, 6.2),   // 0% Hero — wide Shinkai dusk rooftop
      new THREE.Vector3(-2.6, 2.2, 4.1),   // 16% About — near warm kiosk
      new THREE.Vector3(-1.4, 3.05, 1.8),  // 32% Journey — overlooking rail line
      new THREE.Vector3(2.8, 2.55, 2.2),   // 48% Projects — sweeping skyline & signs
      new THREE.Vector3(-0.8, 3.6, 3.4),   // 64% Skills — looking higher into dusk clouds
      new THREE.Vector3(4.2, 2.35, 0.4),   // 78% GitHub — near vending machine & city block
      new THREE.Vector3(1.5, 2.6, -1.6),   // 89% Anime Cinema — framing horizon billboard
      new THREE.Vector3(-2.2, 3.1, 4.8),   // 100% Contact — looking up at radio beacon & stars
    ])
    const look = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 2.1, -14.0),
      new THREE.Vector3(-5.2, 2.0, -7.8),
      new THREE.Vector3(1.8, 2.4, -22.0),
      new THREE.Vector3(-2.2, 2.5, -13.0),
      new THREE.Vector3(0.0, 5.2, -19.0),
      new THREE.Vector3(6.2, 2.2, -11.5),
      new THREE.Vector3(4.6, 2.9, -11.2),
      new THREE.Vector3(-6.8, 6.6, -6.5),
    ])
    return { posCurve: pos, lookCurve: look }
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    const rawY = window.scrollY || 0
    const rawVel = (rawY - lastScrollY.current) / Math.max(dt, 0.016)
    lastScrollY.current = rawY
    if (scrollVelRef) {
      scrollVelRef.current = THREE.MathUtils.damp(scrollVelRef.current, rawVel * 0.015, 6, dt)
    }

    const targetProg = Math.max(0, Math.min(1, rawY / maxScroll))
    smoothProgress.current = THREE.MathUtils.damp(smoothProgress.current, targetProg, 4.2, dt)

    const p = smoothProgress.current
    const targetPos = posCurve.getPointAt(p)
    const targetLook = lookCurve.getPointAt(p)

    const px = active ? (pointerRef?.current?.x || 0) : 0
    const py = active ? (pointerRef?.current?.y || 0) : 0

    camera.position.x = THREE.MathUtils.damp(camera.position.x, targetPos.x + px * 0.65, 3.6, dt)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, targetPos.y - py * 0.35, 3.6, dt)
    camera.position.z = THREE.MathUtils.damp(camera.position.z, targetPos.z, 3.6, dt)

    currentLook.current.lerp(targetLook, Math.min(1, dt * 4.5))
    camera.lookAt(currentLook.current.x + px * 0.4, currentLook.current.y - py * 0.25, currentLook.current.z)

    // Subtle scroll-velocity FOV kick (returns razor-sharp at rest)
    const kick = active ? Math.min(Math.abs(scrollVelRef?.current || 0) * 0.28, 3.8) : 0
    const targetFov = 46 + kick
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 5, dt)
      camera.updateProjectionMatrix()
    }
  })

  return null
}
