import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

// Close-up framing in front of the vending machine at [7.4, 0, -6.2] (rotY -0.45),
// offset slightly back and left so the full machine, floor cables, and puddle reflections frame cleanly.
const VENDING_CAM_POS = new THREE.Vector3(4.95, 1.66, -1.75)
const VENDING_CAM_LOOK = new THREE.Vector3(7.45, 1.12, -6.2)

export default function CameraRig({ pointerRef, scrollVelRef, active, inspectVending = false }) {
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

    const px = active ? (pointerRef?.current?.x || 0) : 0
    const py = active ? (pointerRef?.current?.y || 0) : 0

    let targetPos
    let targetLook
    let dampRate = 3.6

    if (inspectVending) {
      targetPos = VENDING_CAM_POS
      targetLook = VENDING_CAM_LOOK
      dampRate = 4.2
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetPos.x + px * 0.22, dampRate, dt)
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetPos.y - py * 0.12, dampRate, dt)
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetPos.z, dampRate, dt)
      currentLook.current.lerp(targetLook, Math.min(1, dt * 5.2))
      camera.lookAt(currentLook.current.x + px * 0.1, currentLook.current.y - py * 0.08, currentLook.current.z)
    } else {
      const targetProg = Math.max(0, Math.min(1, rawY / maxScroll))
      smoothProgress.current = THREE.MathUtils.damp(smoothProgress.current, targetProg, 4.2, dt)
      const p = smoothProgress.current
      targetPos = posCurve.getPointAt(p)
      targetLook = lookCurve.getPointAt(p)

      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetPos.x + px * 0.65, dampRate, dt)
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetPos.y - py * 0.35, dampRate, dt)
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetPos.z, dampRate, dt)
      currentLook.current.lerp(targetLook, Math.min(1, dt * 4.5))
      camera.lookAt(currentLook.current.x + px * 0.4, currentLook.current.y - py * 0.25, currentLook.current.z)
    }

    // Subtle scroll-velocity FOV kick (tighter focal length when inspecting the vending machine)
    const kick = active && !inspectVending ? Math.min(Math.abs(scrollVelRef?.current || 0) * 0.28, 3.8) : 0
    const targetFov = inspectVending ? 40 : 46 + kick
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4.8, dt)
      camera.updateProjectionMatrix()
    }
  })

  return null
}
