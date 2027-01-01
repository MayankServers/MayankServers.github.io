import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

function createDestinationTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 48
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#070c14'
  ctx.fillRect(0, 0, 256, 48)
  ctx.fillStyle = '#67e8f9'
  ctx.font = '700 20px "JetBrains Mono", monospace'
  ctx.fillText('DEL-2099 CENTRAL', 16, 30)
  ctx.fillStyle = 'rgba(255,138,76,0.9)'
  ctx.fillRect(8, 39, 240, 3)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/**
 * Curved cross-section hull extruded along X for an aerodynamic futuristic metro car.
 */
function buildCarBodyGeometry(length = 3.1, width = 1.06, height = 1.08) {
  const hw = width * 0.5
  const hh = height * 0.5
  const shape = new THREE.Shape()
  // Rounded lower skirt -> vertical tinted side -> curved roof crown
  shape.moveTo(-hw + 0.08, -hh)
  shape.lineTo(hw - 0.08, -hh)
  shape.quadraticCurveTo(hw, -hh, hw, -hh + 0.14)
  shape.lineTo(hw, hh - 0.24)
  shape.quadraticCurveTo(hw, hh - 0.04, hw - 0.18, hh)
  shape.quadraticCurveTo(0, hh + 0.06, -hw + 0.18, hh)
  shape.quadraticCurveTo(-hw, hh - 0.04, -hw, hh - 0.24)
  shape.lineTo(-hw, -hh + 0.14)
  shape.quadraticCurveTo(-hw, -hh, -hw + 0.08, -hh)

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.022,
    bevelSegments: 2,
    curveSegments: 8,
  })
  // Rotate so extrusion depth runs along X (centered at 0)
  geo.rotateY(Math.PI / 2)
  geo.translate(-length * 0.5, 0, 0)
  geo.computeVertexNormals()
  return geo
}

/**
 * Sculpted aerodynamic bullet-nose cone profile for the lead/tail cab.
 */
function buildNoseGeometry(isFront = true) {
  const dir = isFront ? 1 : -1
  const shape = new THREE.Shape()
  shape.moveTo(0, -0.52)
  shape.lineTo(0.88 * dir, -0.46)
  shape.quadraticCurveTo(1.26 * dir, -0.36, 1.32 * dir, -0.18)
  shape.quadraticCurveTo(1.22 * dir, 0.24, 0.58 * dir, 0.48)
  shape.quadraticCurveTo(0.24 * dir, 0.56, 0, 0.56)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.86,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3,
    curveSegments: 10,
  })
  geo.translate(0, 0, -0.43)
  geo.computeVertexNormals()
  return geo
}

function Bogie({ x }) {
  return (
    <group position={[x, -0.62, 0]}>
      {/* Bogie steel side frame */}
      <mesh>
        <boxGeometry args={[0.72, 0.11, 0.84]} />
        <meshStandardMaterial color="#141922" roughness={0.62} metalness={0.78} />
      </mesh>
      {/* Cylindrical steel wheels + axles */}
      {[-0.22, 0.22].map((wx) => (
        <group key={wx} position={[wx, -0.05, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.13, 0.13, 0.94, 14]} />
            <meshStandardMaterial color="#3c4657" roughness={0.32} metalness={0.88} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.98, 8]} />
            <meshStandardMaterial color="#1e2634" roughness={0.45} metalness={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function MetroCar({
  x,
  hullGeo,
  frontNoseGeo,
  rearNoseGeo,
  isLead,
  isTail,
  hasPantograph,
  destTex,
  cyanAccentHdr,
  interiorWarmHdr,
  headLightHdr,
  tailLightHdr,
}) {
  return (
    <group position={[x, 0, 0]}>
      {/* Dark lower chassis / undercarriage skirt */}
      <mesh position={[0, -0.5, 0]}>
        <boxGeometry args={[3.04, 0.16, 0.98]} />
        <meshStandardMaterial color="#121822" roughness={0.68} metalness={0.72} />
      </mesh>

      {/* Main curved brushed-titanium exterior fuselage */}
      <mesh geometry={hullGeo}>
        <meshStandardMaterial color="#b4c0d2" roughness={0.28} metalness={0.78} />
      </mesh>

      {/* Dark recessed upper window belt band on both sides */}
      <mesh position={[0, 0.08, 0.545]}>
        <boxGeometry args={[2.98, 0.44, 0.028]} />
        <meshStandardMaterial color="#0b1320" roughness={0.14} metalness={0.85} />
      </mesh>
      <mesh position={[0, 0.08, -0.545]}>
        <boxGeometry args={[2.98, 0.44, 0.028]} />
        <meshStandardMaterial color="#0b1320" roughness={0.14} metalness={0.85} />
      </mesh>

      {/* Subtle Neo Delhi 2099 cyan aerodynamic accent strip + fine amber pinstripe */}
      <mesh position={[0, -0.22, 0.558]}>
        <boxGeometry args={[3.02, 0.048, 0.018]} />
        <meshBasicMaterial color={cyanAccentHdr} toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.29, 0.556]}>
        <boxGeometry args={[3.02, 0.024, 0.014]} />
        <meshStandardMaterial color="#e07442" roughness={0.4} metalness={0.5} />
      </mesh>

      {/* Individual passenger windows showing warm lit interior cabin, seats & overhead strip */}
      {[-1.08, -0.36, 0.36, 1.08].map((wx, idx) => (
        <group key={wx} position={[wx, 0.1, 0.558]}>
          {/* Recessed warm interior backing */}
          <mesh>
            <planeGeometry args={[0.54, 0.32]} />
            <meshBasicMaterial color={interiorWarmHdr} toneMapped={false} />
          </mesh>
          {/* Interior passenger seat & pole silhouettes */}
          <mesh position={[-0.14, -0.09, 0.004]}>
            <boxGeometry args={[0.14, 0.13, 0.01]} />
            <meshBasicMaterial color="#3b2d26" />
          </mesh>
          <mesh position={[0.14, -0.09, 0.004]}>
            <boxGeometry args={[0.14, 0.13, 0.01]} />
            <meshBasicMaterial color="#3b2d26" />
          </mesh>
          <mesh position={[0, 0, 0.006]}>
            <boxGeometry args={[0.02, 0.32, 0.01]} />
            <meshBasicMaterial color="#1f2937" />
          </mesh>
          {/* Outer vertical window mullion */}
          <mesh position={[0.275, 0, 0.008]}>
            <boxGeometry args={[0.032, 0.36, 0.016]} />
            <meshStandardMaterial color="#273244" roughness={0.35} metalness={0.82} />
          </mesh>
          {/* Tiny twin sliding pocket door seam & indicator LED between bays */}
          {(idx === 0 || idx === 2) && (
            <group position={[0.36, -0.14, 0.008]}>
              <mesh>
                <boxGeometry args={[0.012, 0.62, 0.012]} />
                <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.8} />
              </mesh>
              <mesh position={[0, 0.34, 0.008]}>
                <boxGeometry args={[0.06, 0.022, 0.01]} />
                <meshBasicMaterial color={cyanAccentHdr} toneMapped={false} />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* Rooftop HVAC fairing pod */}
      <mesh position={[0, 0.59, 0]}>
        <boxGeometry args={[1.45, 0.11, 0.72]} />
        <meshStandardMaterial color="#3a475c" roughness={0.46} metalness={0.72} />
      </mesh>

      {/* Articulated diamond-arm roof pantograph on alternate cars */}
      {hasPantograph && (
        <group position={[0.92, 0.62, 0]}>
          <mesh position={[0, 0.18, 0]} rotation={[0, 0, 0.42]}>
            <boxGeometry args={[0.026, 0.42, 0.026]} />
            <meshStandardMaterial color="#64748b" metalness={0.88} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.46, 0]} rotation={[0, 0, -0.42]}>
            <boxGeometry args={[0.022, 0.4, 0.022]} />
            <meshStandardMaterial color="#64748b" metalness={0.88} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.65, 0]}>
            <boxGeometry args={[0.05, 0.028, 0.68]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.22} />
          </mesh>
        </group>
      )}

      {/* Dual articulated wheel bogies */}
      <Bogie x={-0.96} />
      <Bogie x={0.96} />

      {/* Flexible accordion gangway coupler to adjacent car */}
      {!isTail && (
        <mesh position={[-1.66, -0.02, 0]}>
          <boxGeometry args={[0.26, 0.92, 0.84]} />
          <meshStandardMaterial color="#181f2c" roughness={0.82} metalness={0.32} />
        </mesh>
      )}

      {/* Sculpted aerodynamic lead nose cab with raked panoramic windshield, headlights & LED destination */}
      {isLead && (
        <group position={[1.55, 0, 0]}>
          <mesh geometry={frontNoseGeo}>
            <meshStandardMaterial color="#c4cfdf" roughness={0.24} metalness={0.82} />
          </mesh>
          {/* Raked dark panoramic cockpit glass */}
          <mesh position={[0.58, 0.24, 0]} rotation={[0, 0, -0.78]}>
            <boxGeometry args={[0.68, 0.06, 0.82]} />
            <meshStandardMaterial color="#070e1a" roughness={0.08} metalness={0.94} />
          </mesh>
          {/* Glowing LED destination matrix */}
          <mesh position={[0.38, 0.46, 0.46]} rotation={[0, 0.0, 0]}>
            <planeGeometry args={[0.78, 0.14]} />
            <meshBasicMaterial map={destTex} toneMapped={false} />
          </mesh>
          {/* Aerodynamic cyan nose trim */}
          <mesh position={[0.68, -0.22, 0.51]} rotation={[0, 0, 0.06]}>
            <boxGeometry args={[1.18, 0.044, 0.02]} />
            <meshBasicMaterial color={cyanAccentHdr} toneMapped={false} />
          </mesh>
          {/* Twin focused projector headlights */}
          {[-0.24, 0.24].map((hz) => (
            <mesh key={hz} position={[1.28, -0.22, hz]}>
              <sphereGeometry args={[0.075, 10, 10]} />
              <meshBasicMaterial color={headLightHdr} toneMapped={false} />
            </mesh>
          ))}
          {/* Subtle forward volumetric headlight beam cone */}
          <mesh position={[3.9, -0.28, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[1.25, 5.2, 18, 1, true]} />
            <meshBasicMaterial
              color="#fff0cc"
              transparent
              opacity={0.065}
              depthWrite={false}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <pointLight position={[2.2, 0.0, 0.8]} color="#ffe2a8" intensity={14} distance={15} decay={2} />
        </group>
      )}

      {/* Aerodynamic tail nose cab with glowing red marker lights */}
      {isTail && (
        <group position={[-1.55, 0, 0]}>
          <mesh geometry={rearNoseGeo}>
            <meshStandardMaterial color="#b4c0d2" roughness={0.26} metalness={0.8} />
          </mesh>
          <mesh position={[-0.58, 0.24, 0]} rotation={[0, 0, 0.78]}>
            <boxGeometry args={[0.68, 0.06, 0.82]} />
            <meshStandardMaterial color="#070e1a" roughness={0.08} metalness={0.94} />
          </mesh>
          {[-0.24, 0.24].map((tz) => (
            <mesh key={tz} position={[-1.28, -0.2, tz]}>
              <sphereGeometry args={[0.068, 10, 10]} />
              <meshBasicMaterial color={tailLightHdr} toneMapped={false} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  )
}

export default function MetroTrain({ position = [0, 1.4, -27] }) {
  const trainRef = useRef()
  const hullGeo = useMemo(() => buildCarBodyGeometry(3.08, 1.06, 1.08), [])
  const frontNoseGeo = useMemo(() => buildNoseGeometry(true), [])
  const rearNoseGeo = useMemo(() => buildNoseGeometry(false), [])
  const destTex = useMemo(() => createDestinationTexture(), [])

  const cyanAccentHdr = useMemo(() => new THREE.Color('#38e0ff').multiplyScalar(1.45), [])
  const interiorWarmHdr = useMemo(() => new THREE.Color('#ffcf86').multiplyScalar(1.08), [])
  const headLightHdr = useMemo(() => new THREE.Color('#fff4da').multiplyScalar(2.15), [])
  const tailLightHdr = useMemo(() => new THREE.Color('#ff3628').multiplyScalar(1.95), [])
  const railCyanHdr = useMemo(() => new THREE.Color('#4cd2ff').multiplyScalar(1.15), [])
  const railAmberHdr = useMemo(() => new THREE.Color('#ffa858').multiplyScalar(1.15), [])

  useEffect(() => {
    return () => {
      hullGeo.dispose()
      frontNoseGeo.dispose()
      rearNoseGeo.dispose()
      destTex.dispose()
    }
  }, [hullGeo, frontNoseGeo, rearNoseGeo, destTex])

  useFrame((state) => {
    if (trainRef.current) {
      const cycle = (state.clock.elapsedTime * 0.064) % 1
      trainRef.current.position.x = -62 + cycle * 124
    }
  })

  const carCount = 6

  return (
    <group position={position}>
      {/* Upgraded concrete box-girder viaduct with beveled parapets & side cable trays */}
      <mesh>
        <boxGeometry args={[124, 0.72, 2.2]} />
        <meshStandardMaterial color="#1b2230" roughness={0.82} metalness={0.32} />
      </mesh>
      <mesh position={[0, -0.52, 0]}>
        <boxGeometry args={[124, 0.36, 1.45]} />
        <meshStandardMaterial color="#131924" roughness={0.88} metalness={0.25} />
      </mesh>
      {/* Low noise-barrier parapet edges */}
      <mesh position={[0, 0.44, 1.02]}>
        <boxGeometry args={[124, 0.24, 0.16]} />
        <meshStandardMaterial color="#252f42" roughness={0.72} metalness={0.42} />
      </mesh>
      <mesh position={[0, 0.44, -1.02]}>
        <boxGeometry args={[124, 0.24, 0.16]} />
        <meshStandardMaterial color="#252f42" roughness={0.72} metalness={0.42} />
      </mesh>
      {/* Subtle amber/cyan guideway safety light strips */}
      <mesh position={[0, 0.56, 1.08]}>
        <boxGeometry args={[124, 0.036, 0.032]} />
        <meshBasicMaterial color={railAmberHdr} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.34, 1.12]}>
        <boxGeometry args={[124, 0.024, 0.024]} />
        <meshBasicMaterial color={railCyanHdr} toneMapped={false} />
      </mesh>

      {/* Flared hammerhead concrete viaduct piers & overhead catenary masts */}
      {[-48, -32, -16, 0, 16, 32, 48].map((px) => (
        <group key={px} position={[px, 0, 0]}>
          {/* Pier capital */}
          <mesh position={[0, -0.92, 0]}>
            <boxGeometry args={[2.1, 0.55, 2.0]} />
            <meshStandardMaterial color="#1d2534" roughness={0.86} metalness={0.24} />
          </mesh>
          {/* Pier shaft */}
          <mesh position={[0, -9.2, 0]}>
            <boxGeometry args={[1.25, 16.5, 1.35]} />
            <meshStandardMaterial color="#161d29" roughness={0.9} metalness={0.22} />
          </mesh>
          {/* Catenary stanchion mast & cantilever arm */}
          <mesh position={[0, 1.95, -0.98]}>
            <boxGeometry args={[0.12, 3.2, 0.12]} />
            <meshStandardMaterial color="#313f55" roughness={0.48} metalness={0.78} />
          </mesh>
          <mesh position={[0, 3.0, -0.2]}>
            <boxGeometry args={[0.07, 0.07, 1.65]} />
            <meshStandardMaterial color="#3c4d66" roughness={0.42} metalness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Overhead contact wire spanning the viaduct */}
      <mesh position={[0, 2.86, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.015, 0.015, 124, 4]} />
        <meshBasicMaterial color="#0b1018" />
      </mesh>

      {/* Futuristic Japanese-inspired Neo Delhi 2099 Bullet Metro */}
      <group ref={trainRef} position={[-20, 1.12, 0]}>
        {Array.from({ length: carCount }, (_, i) => (
          <MetroCar
            key={i}
            x={-i * 3.36}
            hullGeo={hullGeo}
            frontNoseGeo={frontNoseGeo}
            rearNoseGeo={rearNoseGeo}
            isLead={i === 0}
            isTail={i === carCount - 1}
            hasPantograph={i === 1 || i === 4}
            destTex={destTex}
            cyanAccentHdr={cyanAccentHdr}
            interiorWarmHdr={interiorWarmHdr}
            headLightHdr={headLightHdr}
            tailLightHdr={tailLightHdr}
          />
        ))}
      </group>
    </group>
  )
}
