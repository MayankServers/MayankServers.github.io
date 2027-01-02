import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ambientAudio } from '../../utils/ambientAudio.js'
import {
  TRAIN_DIMS,
  buildBulletNoseGeometry,
  buildCurvedLowerWallGeometry,
  buildCurvedRoofGeometry,
  buildHvacPodGeometry,
  buildNoseWindshieldGeometry,
  buildSkirtFairingGeometry,
  buildViaductGirderGeometry,
  buildWheelsetGeometry,
  createDestinationTexture,
  createMetroBodyTextures,
  createViaductConcreteTextures,
  headlightBeamFrag,
  headlightBeamVert,
} from './metroTrainGeometry.js'

const CAR_COUNT = 8
const VIADUCT_SPAN = 136
const SLEEPER_SPACING = 0.62
const SLEEPER_COUNT = Math.floor((VIADUCT_SPAN - 4) / SLEEPER_SPACING)
const PIER_POSITIONS = [-56, -40, -24, -8, 8, 24, 40, 56]
const DROPPER_POSITIONS = Array.from({ length: 33 }, (_, i) => -64 + i * 4)

// Window pillar X positions leaving wide open passenger window bays and door glazing openings
const PILLAR_SPECS = [
  { x: -2.07, w: 0.16 },
  { x: -1.42, w: 0.11 },
  { x: -0.66, w: 0.11 },
  { x: 0.0, w: 0.045 }, // slender center mullion in wide middle window
  { x: 0.66, w: 0.11 },
  { x: 1.42, w: 0.11 },
  { x: 2.07, w: 0.16 },
]

const DOOR_CENTERS = [-1.04, 1.04]
const BOGIE_OFFSETS = [-1.42, 1.42]

function Bogie({ x, wheelsetGeo, wheelMats, registerWheel }) {
  return (
    <group position={[x, 0, 0]}>
      {/* Twin rotating flanged steel wheelsets resting squarely on rail head (y = 0) */}
      {[-0.36, 0.36].map((wx) => (
        <mesh
          key={wx}
          ref={registerWheel}
          geometry={wheelsetGeo}
          material={wheelMats.steelWheel}
          position={[wx, TRAIN_DIMS.wheelRadius, 0]}
          castShadow
          receiveShadow
        />
      ))}

      {/* Sculpted cast-steel H-frame bogie side beams */}
      {[-0.43, 0.43].map((sz) => (
        <group key={sz}>
          <mesh position={[0, 0.225, sz]} castShadow receiveShadow>
            <boxGeometry args={[1.04, 0.088, 0.068]} />
            <meshStandardMaterial color="#181f2b" roughness={0.58} metalness={0.76} />
          </mesh>
          {/* Upper bolster arch bridging axle boxes */}
          <mesh position={[0, 0.30, sz * 0.96]} castShadow>
            <boxGeometry args={[0.38, 0.075, 0.085]} />
            <meshStandardMaterial color="#1e2635" roughness={0.54} metalness={0.78} />
          </mesh>
          {/* Axle bearing boxes & primary helical coil spring struts */}
          {[-0.36, 0.36].map((wx) => (
            <group key={wx} position={[wx, TRAIN_DIMS.wheelRadius, sz]}>
              <mesh>
                <boxGeometry args={[0.11, 0.10, 0.092]} />
                <meshStandardMaterial color="#252f40" roughness={0.52} metalness={0.74} />
              </mesh>
              <mesh position={[0, 0.075, 0]}>
                <cylinderGeometry args={[0.036, 0.038, 0.08, 8]} />
                <meshStandardMaterial color="#465266" roughness={0.44} metalness={0.82} />
              </mesh>
            </group>
          ))}
          {/* Yaw damper hydraulic cylinder */}
          <mesh position={[0.24, 0.28, sz + Math.sign(sz) * 0.04]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.016, 0.016, 0.36, 6]} />
            <meshStandardMaterial color="#58677e" roughness={0.35} metalness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Secondary pneumatic air-spring suspension bellows connecting bogie to car body */}
      {[-0.34, 0.34].map((sz) => (
        <mesh key={sz} position={[0, 0.39, sz]}>
          <cylinderGeometry args={[0.095, 0.088, 0.12, 10]} />
          <meshStandardMaterial color="#141923" roughness={0.86} metalness={0.18} />
        </mesh>
      ))}

      {/* Transverse bolster beam */}
      <mesh position={[0, 0.32, 0]}>
        <boxGeometry args={[0.24, 0.11, 0.88]} />
        <meshStandardMaterial color="#151c27" roughness={0.62} metalness={0.72} />
      </mesh>
    </group>
  )
}

function ArticulatedPantograph({ x }) {
  // Mounted at roof crown y = 1.72, collector carbon strip lands precisely on contact wire y = 2.52 (height = 0.80)
  const baseY = 1.72
  return (
    <group position={[x, baseY, 0]}>
      {/* Mounting bed frame + 4 ribbed porcelain HV insulators */}
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.68, 0.04, 0.56]} />
        <meshStandardMaterial color="#1d2432" roughness={0.56} metalness={0.78} />
      </mesh>
      {[
        [-0.28, -0.22],
        [-0.28, 0.22],
        [0.28, -0.22],
        [0.28, 0.22],
      ].map(([ix, iz], idx) => (
        <mesh key={idx} position={[ix, 0.075, iz]}>
          <cylinderGeometry args={[0.028, 0.036, 0.085, 8]} />
          <meshStandardMaterial color="#7d4f44" roughness={0.32} metalness={0.15} />
        </mesh>
      ))}

      {/* Pivot base bar */}
      <mesh position={[-0.22, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.44, 8]} />
        <meshStandardMaterial color="#4c596e" roughness={0.35} metalness={0.85} />
      </mesh>

      {/* Single-arm Z-type lower boom */}
      <mesh position={[0.04, 0.29, 0]} rotation={[0, 0, -0.82]}>
        <boxGeometry args={[0.036, 0.62, 0.044]} />
        <meshStandardMaterial color="#8796ab" roughness={0.28} metalness={0.88} />
      </mesh>
      {/* Parallel linkage pushrod */}
      <mesh position={[0.01, 0.29, 0.08]} rotation={[0, 0, -0.82]}>
        <boxGeometry args={[0.014, 0.59, 0.014]} />
        <meshStandardMaterial color="#58667b" roughness={0.32} metalness={0.86} />
      </mesh>

      {/* Knee joint housing */}
      <mesh position={[0.26, 0.47, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.028, 0.028, 0.16, 8]} />
        <meshStandardMaterial color="#3c485a" roughness={0.4} metalness={0.84} />
      </mesh>

      {/* Upper articulated twin arms */}
      {[-0.08, 0.08].map((az) => (
        <mesh key={az} position={[0.10, 0.63, az]} rotation={[0, 0, 0.78]}>
          <boxGeometry args={[0.022, 0.46, 0.022]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.25} metalness={0.9} />
        </mesh>
      ))}

      {/* Collector pan head with twin carbon contact strips resting at exact wire height (y = 0.80 local => 2.52 train-local) */}
      <group position={[-0.05, 0.79, 0]}>
        {[-0.045, 0.045].map((cz) => (
          <mesh key={cz} position={[0, 0.008, cz]}>
            <boxGeometry args={[0.028, 0.018, 0.72]} />
            <meshStandardMaterial color="#1a1d24" roughness={0.42} metalness={0.62} />
          </mesh>
        ))}
        {/* Curved downward horns at ends of collector bow */}
        {[-0.41, 0.41].map((hz) => (
          <mesh key={hz} position={[0, -0.025, hz]} rotation={[hz > 0 ? 0.55 : -0.55, 0, 0]}>
            <boxGeometry args={[0.024, 0.016, 0.14]} />
            <meshStandardMaterial color="#a0aec0" roughness={0.26} metalness={0.9} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function MetroCar({
  x,
  geos,
  mats,
  colors,
  isLead,
  isTail,
  hasPantograph,
  destTex,
  registerWheel,
  headlightBeamMat,
}) {
  const spotRef = useRef()
  const spotTargetRef = useRef()

  useEffect(() => {
    if (isLead && spotRef.current && spotTargetRef.current) {
      spotRef.current.target = spotTargetRef.current
    }
  }, [isLead])

  return (
    <group position={[x, 0, 0]}>
      {/* Main solid structural underframe floor slab */}
      <mesh position={[0, 0.50, 0]} castShadow receiveShadow>
        <boxGeometry args={[TRAIN_DIMS.carLength, 0.08, TRAIN_DIMS.carHalfWidth * 1.92]} />
        <meshStandardMaterial color="#1a212e" roughness={0.68} metalness={0.72} />
      </mesh>

      {/* Detailed undercarriage equipment bays tucked between bogies (traction inverter, air tanks, battery) */}
      <group position={[0, 0.36, 0]}>
        <mesh position={[-0.42, 0, 0]} castShadow>
          <boxGeometry args={[0.72, 0.19, 0.78]} />
          <meshStandardMaterial color="#171e29" roughness={0.65} metalness={0.74} />
        </mesh>
        <mesh position={[0.42, 0.01, 0]} castShadow>
          <boxGeometry args={[0.64, 0.17, 0.74]} />
          <meshStandardMaterial color="#1e2736" roughness={0.58} metalness={0.78} />
        </mesh>
        {/* Cylindrical air brake reservoirs */}
        {[-0.22, 0.22].map((rz) => (
          <mesh key={rz} position={[0, -0.02, rz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.068, 0.068, 0.52, 10]} />
            <meshStandardMaterial color="#2a3548" roughness={0.48} metalness={0.78} />
          </mesh>
        ))}
      </group>

      {/* Curved acoustic lower side skirt fairings between bogies with subtle cyan edge accent */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh
            geometry={geos.skirtFairing}
            material={mats.skirt}
            position={[0, 0, side * 0.555]}
            castShadow
            receiveShadow
          />
          {/* Restrained cyan underbody pin-stripe recessed near lower sill */}
          <mesh position={[0, 0.54, side * 0.606]}>
            <boxGeometry args={[TRAIN_DIMS.carLength - 0.14, 0.024, 0.014]} />
            <meshBasicMaterial color={colors.cyanAccent} toneMapped={false} />
          </mesh>
          {/* Warm amber corporate stripe along waist beltline */}
          <mesh position={[0, 0.89, side * 0.602]}>
            <boxGeometry args={[TRAIN_DIMS.carLength - 0.06, 0.026, 0.012]} />
            <meshStandardMaterial color="#d46b3b" roughness={0.36} metalness={0.55} />
          </mesh>
        </group>
      ))}

      {/* Curved brushed stainless-steel lower side walls (both sides) */}
      <mesh geometry={geos.lowerWallPos} material={mats.bodyMetal} castShadow receiveShadow />
      <mesh geometry={geos.lowerWallNeg} material={mats.bodyMetal} castShadow receiveShadow />

      {/* Continuous curved aluminum roof crown & upper window cant-rails */}
      <mesh geometry={geos.roofShell} material={mats.bodyRoof} castShadow receiveShadow />

      {/* Window belt pillars + transparent reflective dark-tinted safety glass (real open cavities!) */}
      {[-1, 1].map((side) => (
        <group key={side}>
          {PILLAR_SPECS.map((p) => (
            <mesh
              key={p.x}
              position={[p.x, (TRAIN_DIMS.windowSillY + TRAIN_DIMS.windowTopY) * 0.5, side * 0.588]}
              castShadow
            >
              <boxGeometry args={[p.w, TRAIN_DIMS.windowTopY - TRAIN_DIMS.windowSillY + 0.02, 0.052]} />
              <meshStandardMaterial color="#232e40" roughness={0.32} metalness={0.82} />
            </mesh>
          ))}

          {/* Thin reflective tinted glass sheet spanning window belt (keeps interior crisp & warm) */}
          <mesh position={[0, (TRAIN_DIMS.windowSillY + TRAIN_DIMS.windowTopY) * 0.5, side * 0.578]}>
            <planeGeometry args={[TRAIN_DIMS.carLength - 0.16, TRAIN_DIMS.windowTopY - TRAIN_DIMS.windowSillY]} />
            <meshStandardMaterial
              color="#7eb0db"
              transparent
              opacity={0.16}
              roughness={0.07}
              metalness={0.45}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>

          {/* Detailed double-leaf sliding pocket doors (solid lower panel + aluminum stiles + real upper glazing opening) */}
          {DOOR_CENTERS.map((dx) => (
            <group key={dx} position={[dx, 0, side * 0.602]}>
              {/* Lower brushed metallic door kick panel */}
              <mesh position={[0, 0.74, 0]}>
                <boxGeometry args={[0.60, 0.40, 0.022]} />
                <meshStandardMaterial color="#cfd9e6" roughness={0.34} metalness={0.48} />
              </mesh>
              {/* Threshold sill plate */}
              <mesh position={[0, 0.545, side * 0.008]}>
                <boxGeometry args={[0.62, 0.02, 0.032]} />
                <meshStandardMaterial color="#708098" roughness={0.36} metalness={0.72} />
              </mesh>
              {/* Dark rubber center weather-strip seam dividing twin leaves */}
              <mesh position={[0, 1.02, side * 0.006]}>
                <boxGeometry args={[0.024, 0.94, 0.024]} />
                <meshStandardMaterial color="#121a26" roughness={0.82} metalness={0.22} />
              </mesh>
              {/* Aluminum door perimeter frame stiles & lintel */}
              <mesh position={[-0.295, 1.02, 0]}>
                <boxGeometry args={[0.03, 0.96, 0.028]} />
                <meshStandardMaterial color="#8d9db2" roughness={0.32} metalness={0.62} />
              </mesh>
              <mesh position={[0.295, 1.02, 0]}>
                <boxGeometry args={[0.03, 0.96, 0.028]} />
                <meshStandardMaterial color="#8d9db2" roughness={0.32} metalness={0.62} />
              </mesh>
              <mesh position={[0, 1.485, 0]}>
                <boxGeometry args={[0.62, 0.045, 0.028]} />
                <meshStandardMaterial color="#8d9db2" roughness={0.32} metalness={0.62} />
              </mesh>
              {/* Subtle door status LED indicator bar above door header */}
              <mesh position={[0, 1.535, side * 0.008]}>
                <boxGeometry args={[0.14, 0.02, 0.014]} />
                <meshBasicMaterial color={colors.cyanAccent} toneMapped={false} />
              </mesh>
            </group>
          ))}

          {/* Compact side destination LED matrix above center window */}
          <mesh position={[0, 1.48, side * 0.604]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}>
            <planeGeometry args={[0.78, 0.12]} />
            <meshBasicMaterial map={destTex} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* ====== WARM ILLUMINATED 3D PASSENGER CABIN INTERIOR ====== */}
      {/* Cabin floor & subtle center aisle strip */}
      <mesh position={[0, TRAIN_DIMS.floorTopY + 0.01, 0]}>
        <boxGeometry args={[TRAIN_DIMS.carLength - 0.12, 0.02, TRAIN_DIMS.carHalfWidth * 1.82]} />
        <meshStandardMaterial color="#6e5a47" emissive="#8f6236" emissiveIntensity={0.38} roughness={0.78} />
      </mesh>
      <mesh position={[0, TRAIN_DIMS.floorTopY + 0.022, 0]}>
        <boxGeometry args={[TRAIN_DIMS.carLength - 0.16, 0.008, 0.28]} />
        <meshStandardMaterial color="#b09172" emissive="#a87440" emissiveIntensity={0.32} roughness={0.7} />
      </mesh>

      {/* Warm tungsten overhead LED ceiling diffuser strips illuminating cabin & spilling through windows */}
      {[-0.22, 0.22].map((lz) => (
        <mesh key={lz} position={[0, 1.44, lz]}>
          <boxGeometry args={[TRAIN_DIMS.carLength - 0.28, 0.032, 0.16]} />
          <meshBasicMaterial color={colors.interiorWarm} toneMapped={false} />
        </mesh>
      ))}
      {/* Warm cream illuminated ceiling arch liner behind LED coves */}
      <mesh position={[0, 1.54, 0]}>
        <boxGeometry args={[TRAIN_DIMS.carLength - 0.12, 0.05, 1.02]} />
        <meshStandardMaterial
          color="#ffe8bd"
          emissive="#ffbe68"
          emissiveIntensity={1.15}
          roughness={0.72}
        />
      </mesh>

      {/* Longitudinal Japanese commuter bench seating along both inner walls + warm side panels */}
      {[-1, 1].map((side) => (
        <group key={side}>
          {/* Inner wainscoting wall below window sill (warm cream lit by ceiling LEDs) */}
          <mesh position={[0, 0.74, side * 0.51]}>
            <boxGeometry args={[TRAIN_DIMS.carLength - 0.14, 0.40, 0.022]} />
            <meshStandardMaterial
              color="#f0dcc0"
              emissive="#ffbd6b"
              emissiveIntensity={0.78}
              roughness={0.68}
            />
          </mesh>

          {/* Bench seats positioned between doors: ends + wide middle section */}
          {[
            { x: -1.72, len: 0.62 },
            { x: 0.0, len: 1.24 },
            { x: 1.72, len: 0.62 },
          ].map((seat) => (
            <group key={seat.x} position={[seat.x, 0, side * 0.36]}>
              {/* Seat cushion */}
              <mesh position={[0, 0.74, 0]}>
                <boxGeometry args={[seat.len, 0.095, 0.26]} />
                <meshStandardMaterial
                  color="#4d6fa0"
                  emissive="#3b5a8a"
                  emissiveIntensity={0.72}
                  roughness={0.86}
                />
              </mesh>
              {/* Angled moquette seat backrest */}
              <mesh position={[0, 0.90, side * 0.105]}>
                <boxGeometry args={[seat.len, 0.29, 0.065]} />
                <meshStandardMaterial
                  color="#3e608f"
                  emissive="#2d4870"
                  emissiveIntensity={0.68}
                  roughness={0.86}
                />
              </mesh>
              {/* Modesty end partitions flanking door vestibules */}
              {[-seat.len * 0.5, seat.len * 0.5].map((px) => (
                <mesh key={px} position={[px, 0.98, 0]}>
                  <boxGeometry args={[0.028, 0.56, 0.28]} />
                  <meshStandardMaterial color="#f2dfc4" emissive="#ffb966" emissiveIntensity={0.62} roughness={0.62} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Overhead horizontal brushed-steel grab handrail */}
          <mesh position={[0, 1.36, side * 0.24]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.012, TRAIN_DIMS.carLength - 0.32, 6]} />
            <meshStandardMaterial color="#e2e8f0" emissive="#ffbe73" emissiveIntensity={0.35} metalness={0.6} roughness={0.32} />
          </mesh>
        </group>
      ))}

      {/* Vertical stainless stanchion poles framing door vestibules & center aisle */}
      {[-1.38, -0.68, 0.0, 0.68, 1.38].map((px) => (
        <mesh key={px} position={[px, 1.05, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 1.02, 6]} />
          <meshStandardMaterial color="#e2e8f0" emissive="#ffd08e" emissiveIntensity={0.38} metalness={0.58} roughness={0.28} />
        </mesh>
      ))}

      {/* Warm inner end bulkheads so you see warm architectural structure at car ends */}
      {[-TRAIN_DIMS.carLength * 0.5 + 0.04, TRAIN_DIMS.carLength * 0.5 - 0.04].map((ex) => (
        <mesh key={ex} position={[ex, 1.05, 0]}>
          <boxGeometry args={[0.06, 1.04, TRAIN_DIMS.carHalfWidth * 1.9]} />
          <meshStandardMaterial color="#b09172" emissive="#e8a45c" emissiveIntensity={0.52} roughness={0.72} />
        </mesh>
      ))}

      {/* Low-profile beveled rooftop HVAC fairing pods with dark fan louver grilles */}
      {[-1.08, 1.08].map((hx, idx) =>
        hasPantograph && idx === 1 ? null : (
          <group key={hx} position={[hx, TRAIN_DIMS.roofCrownY - 0.025, 0]}>
            <mesh geometry={geos.hvacPod} material={mats.hvac} castShadow receiveShadow />
            {/* Dark twin rooftop exhaust fan grilles */}
            {[-0.42, 0.42].map((fx) => (
              <mesh key={fx} position={[fx, 0.165, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.20, 12]} />
                <meshStandardMaterial color="#11161f" roughness={0.82} metalness={0.4} />
              </mesh>
            ))}
          </group>
        )
      )}

      {/* Articulated single-arm pantograph contacting the overhead catenary wire */}
      {hasPantograph && <ArticulatedPantograph x={1.08} />}

      {/* Dual articulated wheel bogies with coil springs & spinning flanged wheels */}
      {BOGIE_OFFSETS.map((bx) => (
        <Bogie
          key={bx}
          x={bx}
          wheelsetGeo={geos.wheelset}
          wheelMats={mats}
          registerWheel={registerWheel}
        />
      ))}

      {/* Flexible 3-pleat accordion gangway bellows & lower steel coupler between cars */}
      {!isTail && (
        <group position={[-TRAIN_DIMS.carPitch * 0.5, 0, 0]}>
          {[-0.08, 0, 0.08].map((gx) => (
            <mesh key={gx} position={[gx, 1.02, 0]}>
              <boxGeometry args={[0.055, 0.98, 0.90]} />
              <meshStandardMaterial color="#161c26" roughness={0.88} metalness={0.22} />
            </mesh>
          ))}
          <mesh position={[0, 0.42, 0]}>
            <boxGeometry args={[0.36, 0.10, 0.18]} />
            <meshStandardMaterial color="#2c3749" roughness={0.48} metalness={0.82} />
          </mesh>
        </group>
      )}

      {/* ====== SCULPTED AERODYNAMIC LEAD BULLET NOSE ====== */}
      {isLead && (
        <group position={[TRAIN_DIMS.carLength * 0.5 - 0.12, 0, 0]}>
          <mesh geometry={geos.frontNose} material={mats.noseMetal} castShadow receiveShadow />
          {/* Compound-curved dark panoramic wraparound cockpit glass */}
          <mesh geometry={geos.frontWindshield} material={mats.windshield} />

          {/* Subtle recessed cab wiper blade */}
          <mesh position={[0.92, 1.12, 0.14]} rotation={[0.12, 0, -0.62]}>
            <boxGeometry args={[0.42, 0.012, 0.014]} />
            <meshStandardMaterial color="#11161f" roughness={0.4} metalness={0.85} />
          </mesh>

          {/* Front LED matrix destination display nested cleanly across upper brow */}
          <group position={[0.28, 1.655, 0]} rotation={[0, Math.PI / 2, 0]}>
            <mesh rotation={[-0.48, 0, 0]}>
              <planeGeometry args={[0.56, 0.088]} />
              <meshBasicMaterial map={destTex} toneMapped={false} />
            </mesh>
          </group>

          {/* Sleek lower cyan cheek pinstripe sweeping down the nose */}
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[0.84, 0.56, side * 0.46]}
              rotation={[0, side * -0.29, -0.05]}
            >
              <boxGeometry args={[1.18, 0.024, 0.016]} />
              <meshBasicMaterial color={colors.cyanAccent} toneMapped={false} />
            </mesh>
          ))}

          {/* Tucked flush coupler seam cap sitting inside the lower nose chin */}
          <mesh position={[1.48, 0.56, 0]} rotation={[0, 0, 0.22]}>
            <boxGeometry args={[0.22, 0.075, 0.16]} />
            <meshStandardMaterial color="#141c29" roughness={0.58} metalness={0.62} />
          </mesh>

          {/* Twin sculpted cheek headlight projector bezels & bright warm-white LED lenses */}
          {[-0.31, 0.31].map((hz) => (
            <group key={hz} position={[1.50, 0.68, hz]}>
              {/* Dark recessed bezel housing */}
              <mesh rotation={[0, Math.sign(hz) * -0.35, -0.24]}>
                <boxGeometry args={[0.20, 0.095, 0.13]} />
                <meshStandardMaterial color="#0d131d" roughness={0.38} metalness={0.78} />
              </mesh>
              {/* Dual stacked LED projector optics */}
              <mesh position={[0.085, 0.012, Math.sign(hz) * 0.01]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.032, 0.032, 0.04, 10]} />
                <meshBasicMaterial color={colors.headLight} toneMapped={false} />
              </mesh>
              <mesh position={[0.085, -0.018, Math.sign(hz) * 0.035]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.025, 0.025, 0.04, 10]} />
                <meshBasicMaterial color={colors.headLight} toneMapped={false} />
              </mesh>
            </group>
          ))}

          {/* Slim recessed brow marker LED bar on roof eyebrow */}
          <mesh position={[0.10, 1.725, 0]}>
            <boxGeometry args={[0.04, 0.018, 0.24]} />
            <meshBasicMaterial color={colors.headLightSoft} toneMapped={false} />
          </mesh>

          {/* Soft custom GLSL volumetric twin headlight beams slicing forward down the track (+X) */}
          {[-0.25, 0.25].map((hz) => (
            <mesh
              key={hz}
              position={[6.35, 0.50, hz * 1.12]}
              rotation={[0, 0, Math.PI / 2 - 0.038]}
              material={headlightBeamMat}
            >
              <coneGeometry args={[1.18, 9.6, 18, 1, true]} />
            </mesh>
          ))}

          {/* REAL dynamic SpotLight actively illuminating the steel rails, concrete deck, parapets & masts ahead! */}
          <spotLight
            ref={spotRef}
            position={[1.76, 0.72, 0]}
            color="#fff2d6"
            intensity={135}
            distance={40}
            angle={0.40}
            penumbra={0.62}
            decay={1.4}
          />
          <object3D ref={spotTargetRef} position={[18.5, -0.25, 0]} />
          {/* Soft cool-white forward track graze ahead of nose tip */}
          <pointLight position={[3.6, 0.58, 0]} color="#fff3d6" intensity={5.5} distance={10} decay={2} />
        </group>
      )}

      {/* ====== SCULPTED AERODYNAMIC TAIL BULLET NOSE ====== */}
      {isTail && (
        <group position={[-TRAIN_DIMS.carLength * 0.5 + 0.12, 0, 0]}>
          <mesh geometry={geos.rearNose} material={mats.noseMetal} castShadow receiveShadow />
          <mesh geometry={geos.rearWindshield} material={mats.windshield} />

          {/* Flush rear coupler recess */}
          <mesh position={[-1.48, 0.56, 0]} rotation={[0, 0, -0.22]}>
            <boxGeometry args={[0.22, 0.075, 0.16]} />
            <meshStandardMaterial color="#141c29" roughness={0.58} metalness={0.62} />
          </mesh>

          {/* Twin glowing ruby-red tail marker bezels */}
          {[-0.31, 0.31].map((tz) => (
            <group key={tz} position={[-1.50, 0.68, tz]}>
              <mesh rotation={[0, Math.sign(tz) * 0.35, 0.24]}>
                <boxGeometry args={[0.20, 0.095, 0.13]} />
                <meshStandardMaterial color="#160a0d" roughness={0.4} metalness={0.8} />
              </mesh>
              <mesh position={[-0.08, 0, Math.sign(tz) * 0.015]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.036, 0.036, 0.04, 10]} />
                <meshBasicMaterial color={colors.tailLight} toneMapped={false} />
              </mesh>
            </group>
          ))}
          <pointLight position={[-2.6, 0.52, 0]} color="#ff3a2d" intensity={6} distance={8} decay={2} />
        </group>
      )}
    </group>
  )
}

export default function MetroTrain({ position = [0, 1.4, -27], cameraFxRef }) {
  const trainRef = useRef()
  const sleepersRef = useRef()
  const wheelRefs = useRef([])
  const lastXRef = useRef(-6)
  const prevMidXRef = useRef(12)
  const passCooldownRef = useRef(0)
  const wheelAngleRef = useRef(0)
  const trainPhaseRef = useRef(0.55)

  const registerWheel = (el) => {
    if (el && !wheelRefs.current.includes(el)) {
      wheelRefs.current.push(el)
    }
  }

  const geos = useMemo(() => {
    return {
      lowerWallPos: buildCurvedLowerWallGeometry(TRAIN_DIMS.carLength, 1),
      lowerWallNeg: buildCurvedLowerWallGeometry(TRAIN_DIMS.carLength, -1),
      roofShell: buildCurvedRoofGeometry(TRAIN_DIMS.carLength),
      frontNose: buildBulletNoseGeometry(TRAIN_DIMS.noseLength, true),
      rearNose: buildBulletNoseGeometry(TRAIN_DIMS.noseLength, false),
      frontWindshield: buildNoseWindshieldGeometry(TRAIN_DIMS.noseLength, true),
      rearWindshield: buildNoseWindshieldGeometry(TRAIN_DIMS.noseLength, false),
      wheelset: buildWheelsetGeometry(),
      hvacPod: buildHvacPodGeometry(1.48, 0.78, 0.16),
      skirtFairing: buildSkirtFairingGeometry(1.88),
      viaductGirder: buildViaductGirderGeometry(VIADUCT_SPAN),
    }
  }, [])

  const bodyTex = useMemo(() => createMetroBodyTextures(), [])
  const concreteTex = useMemo(() => createViaductConcreteTextures(), [])
  const destTex = useMemo(() => createDestinationTexture('DEL-2099 CENTRAL', 'RAPID'), [])

  const mats = useMemo(() => {
    return {
      bodyMetal: new THREE.MeshStandardMaterial({
        color: '#eef2f9',
        map: bodyTex.map,
        roughnessMap: bodyTex.roughnessMap,
        bumpMap: bodyTex.bumpMap,
        bumpScale: 0.012,
        metalness: 0.36,
        roughness: 0.85,
      }),
      bodyRoof: new THREE.MeshStandardMaterial({
        color: '#c8d3e3',
        roughnessMap: bodyTex.roughnessMap,
        metalness: 0.46,
        roughness: 0.88,
      }),
      noseMetal: new THREE.MeshStandardMaterial({
        color: '#dce4ef',
        roughness: 0.28,
        metalness: 0.52,
      }),
      windshield: new THREE.MeshStandardMaterial({
        color: '#071120',
        roughness: 0.06,
        metalness: 0.92,
      }),
      skirt: new THREE.MeshStandardMaterial({
        color: '#2c374b',
        roughness: 0.52,
        metalness: 0.62,
      }),
      hvac: new THREE.MeshStandardMaterial({
        color: '#5a687e',
        roughness: 0.44,
        metalness: 0.6,
      }),
      steelWheel: new THREE.MeshStandardMaterial({
        color: '#6e7b8f',
        roughness: 0.26,
        metalness: 0.9,
      }),
      concrete: new THREE.MeshStandardMaterial({
        map: concreteTex.map,
        roughnessMap: concreteTex.roughnessMap,
        bumpMap: concreteTex.bumpMap,
        bumpScale: 0.018,
        roughness: 1.0,
        metalness: 0.14,
      }),
    }
  }, [bodyTex, concreteTex])

  const headlightBeamMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: headlightBeamVert,
        fragmentShader: headlightBeamFrag,
        uniforms: {
          uColor: { value: new THREE.Color('#fff2cf') },
          uIntensity: { value: 0.20 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    []
  )

  const colors = useMemo(
    () => ({
      cyanAccent: new THREE.Color('#00e5ff').multiplyScalar(1.75),
      interiorWarm: new THREE.Color('#ffe09e').multiplyScalar(1.72),
      cabGlow: new THREE.Color('#00e5ff').multiplyScalar(1.55),
      headLight: new THREE.Color('#fff6e0').multiplyScalar(2.35),
      headLightSoft: new THREE.Color('#fff4d8').multiplyScalar(1.5),
      tailLight: new THREE.Color('#ff20c8').multiplyScalar(2.15),
      railAmber: new THREE.Color('#ff762e').multiplyScalar(1.55),
      railCyan: new THREE.Color('#00e5ff').multiplyScalar(1.62),
    }),
    []
  )

  // Populate instanced concrete railway sleepers along the full viaduct span
  useEffect(() => {
    if (!sleepersRef.current) return
    const dummy = new THREE.Object3D()
    for (let i = 0; i < SLEEPER_COUNT; i += 1) {
      const sx = -VIADUCT_SPAN * 0.5 + 2 + i * SLEEPER_SPACING
      dummy.position.set(sx, 0.37, 0)
      dummy.updateMatrix()
      sleepersRef.current.setMatrixAt(i, dummy.matrix)
    }
    sleepersRef.current.instanceMatrix.needsUpdate = true
  }, [])

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose())
      Object.values(bodyTex).forEach((t) => t.dispose())
      Object.values(concreteTex).forEach((t) => t.dispose())
      destTex.dispose()
      Object.values(mats).forEach((m) => m.dispose())
      headlightBeamMat.dispose()
    }
  }, [geos, bodyTex, concreteTex, destTex, mats, headlightBeamMat])

  useFrame((state, delta) => {
    if (!trainRef.current) return
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const fx = cameraFxRef?.current
    const speedMult = fx?.trainPaused ? 0 : fx?.trainSpeed || 1
    // Brisk elevated express sweep (~14.7s full loop at 1x; 2x/3x/pause update smoothly with zero jump)
    trainPhaseRef.current = (trainPhaseRef.current + dt * 0.068 * speedMult) % 1
    const cycle = trainPhaseRef.current
    const nextX = -68 + cycle * 136
    let dx = nextX - lastXRef.current
    if (dx < -40) dx = 0 // loop wrap reset
    lastXRef.current = nextX

    const halfTrainLen = ((CAR_COUNT - 1) * TRAIN_DIMS.carPitch) * 0.5
    const midX = nextX - halfTrainLen
    if (cameraFxRef?.current) {
      cameraFxRef.current.trainLeadX = nextX
      cameraFxRef.current.trainMidX = midX
    }

    passCooldownRef.current = Math.max(0, passCooldownRef.current - dt)
    if (prevMidXRef.current < 0 && midX >= 0 && passCooldownRef.current <= 0) {
      passCooldownRef.current = 3.2
      ambientAudio.playTrainPass({ panStart: -0.82, panEnd: 0.82, duration: 2.5 })
      if (cameraFxRef?.current) {
        cameraFxRef.current.shake = Math.max(cameraFxRef.current.shake || 0, 1.0)
      }
    }
    prevMidXRef.current = midX

    trainRef.current.position.x = nextX
    // Subtle realistic suspension micro-heave & rail-joint roll
    trainRef.current.position.y = TRAIN_DIMS.railTopY + Math.sin(t * 7.2) * 0.003
    trainRef.current.rotation.x = Math.sin(t * 3.1) * 0.0022

    // Synchronize all flanged steel wheelsets to exact physical rolling speed
    wheelAngleRef.current -= dx / TRAIN_DIMS.wheelRadius
    const list = wheelRefs.current
    for (let i = 0; i < list.length; i += 1) {
      if (list[i]) list[i].rotation.z = wheelAngleRef.current
    }
  })

  return (
    <group position={position}>
      {/* Trapezoidal Japanese concrete box-girder viaduct */}
      <mesh geometry={geos.viaductGirder} material={mats.concrete} receiveShadow castShadow />

      {/* Instanced concrete railway sleepers / ties */}
      <instancedMesh ref={sleepersRef} args={[null, null, SLEEPER_COUNT]} receiveShadow>
        <boxGeometry args={[0.18, 0.06, 1.12]} />
        <meshStandardMaterial color="#252c3a" roughness={0.92} metalness={0.12} />
      </instancedMesh>

      {/* Twin flanged steel running rails (top surface at EXACTLY y = +0.48) */}
      {[-TRAIN_DIMS.railGaugeHalf, TRAIN_DIMS.railGaugeHalf].map((rz) => (
        <group key={rz} position={[0, 0, rz]}>
          {/* Rail base foot */}
          <mesh position={[0, 0.409, 0]} receiveShadow>
            <boxGeometry args={[VIADUCT_SPAN, 0.018, 0.09]} />
            <meshStandardMaterial color="#2a303c" roughness={0.62} metalness={0.78} />
          </mesh>
          {/* Rail vertical web */}
          <mesh position={[0, 0.439, 0]}>
            <boxGeometry args={[VIADUCT_SPAN, 0.042, 0.022]} />
            <meshStandardMaterial color="#3c434f" roughness={0.58} metalness={0.82} />
          </mesh>
          {/* Polished steel running rail head catching warm headlight specular */}
          <mesh position={[0, 0.469, 0]} receiveShadow>
            <boxGeometry args={[VIADUCT_SPAN, 0.022, 0.056]} />
            <meshStandardMaterial color="#8c97a8" roughness={0.22} metalness={0.94} />
          </mesh>
        </group>
      ))}

      {/* Concrete acoustic noise-barrier parapets & cable ducts */}
      {[-1.18, 1.18].map((pz) => (
        <group key={pz}>
          <mesh position={[0, 0.42, pz]} material={mats.concrete} receiveShadow castShadow>
            <boxGeometry args={[VIADUCT_SPAN, 0.34, 0.16]} />
          </mesh>
          {/* Beveled steel parapet coping cap */}
          <mesh position={[0, 0.60, pz]}>
            <boxGeometry args={[VIADUCT_SPAN, 0.04, 0.21]} />
            <meshStandardMaterial color="#313c50" roughness={0.52} metalness={0.68} />
          </mesh>
        </group>
      ))}

      {/* Restrained guideway safety marker strips */}
      <mesh position={[0, 0.625, 1.25]}>
        <boxGeometry args={[VIADUCT_SPAN, 0.022, 0.02]} />
        <meshBasicMaterial color={colors.railAmber} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.28, 1.29]}>
        <boxGeometry args={[VIADUCT_SPAN, 0.02, 0.018]} />
        <meshBasicMaterial color={colors.railCyan} toneMapped={false} />
      </mesh>

      {/* Hammerhead concrete viaduct piers & steel overhead catenary stanchion masts */}
      {PIER_POSITIONS.map((px) => (
        <group key={px} position={[px, 0, 0]}>
          {/* Pier flared capital */}
          <mesh position={[0, -0.84, 0]} material={mats.concrete} receiveShadow castShadow>
            <boxGeometry args={[2.15, 0.56, 2.05]} />
          </mesh>
          {/* Pier concrete column shaft */}
          <mesh position={[0, -9.2, 0]} material={mats.concrete} receiveShadow>
            <boxGeometry args={[1.28, 16.5, 1.38]} />
          </mesh>
          {/* Steel catenary H-mast & angled cantilever arm */}
          <mesh position={[0, 1.98, -1.08]} castShadow>
            <boxGeometry args={[0.12, 3.45, 0.12]} />
            <meshStandardMaterial color="#334055" roughness={0.46} metalness={0.78} />
          </mesh>
          <mesh position={[0, 3.0, -0.44]}>
            <boxGeometry args={[0.065, 0.065, 1.38]} />
            <meshStandardMaterial color="#3f4e66" roughness={0.42} metalness={0.82} />
          </mesh>
          <mesh position={[0, 3.36, -0.48]}>
            <boxGeometry args={[0.055, 0.055, 1.30]} />
            <meshStandardMaterial color="#36445a" roughness={0.44} metalness={0.8} />
          </mesh>
          {/* Diagonal bracing stay */}
          <mesh position={[0, 3.18, -0.66]} rotation={[0.45, 0, 0]}>
            <boxGeometry args={[0.032, 0.032, 0.72]} />
            <meshStandardMaterial color="#485973" roughness={0.4} metalness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Overhead contact wire (y = 3.00 -> matches pantograph exactly!), messenger wire & vertical droppers */}
      <mesh position={[0, TRAIN_DIMS.railTopY + TRAIN_DIMS.wireHeightAboveRail, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.013, 0.013, VIADUCT_SPAN, 4]} />
        <meshBasicMaterial color="#0b111a" />
      </mesh>
      <mesh position={[0, TRAIN_DIMS.railTopY + TRAIN_DIMS.wireHeightAboveRail + 0.36, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.012, VIADUCT_SPAN, 4]} />
        <meshBasicMaterial color="#0f1724" />
      </mesh>
      {DROPPER_POSITIONS.map((dx) => (
        <mesh key={dx} position={[dx, TRAIN_DIMS.railTopY + TRAIN_DIMS.wireHeightAboveRail + 0.18, 0]}>
          <boxGeometry args={[0.012, 0.36, 0.012]} />
          <meshBasicMaterial color="#0c131d" />
        </mesh>
      ))}

      {/* Realistic Futuristic Japanese Elevated Bullet Metro */}
      <group ref={trainRef} position={[-6, TRAIN_DIMS.railTopY, 0]}>
        {/* Traveling warm amber illumination washing DEV.LAB, ANIME 129+, parapet & wet puddles (no shadows) */}
        <pointLight
          position={[-2.0, 1.7, 4.4]}
          color="#ff9b3d"
          intensity={24}
          distance={26}
          decay={1.65}
        />
        <pointLight
          position={[-16.0, 1.5, 4.2]}
          color="#ffb463"
          intensity={16}
          distance={24}
          decay={1.7}
        />
        {Array.from({ length: CAR_COUNT }, (_, i) => (
          <MetroCar
            key={i}
            x={-i * TRAIN_DIMS.carPitch}
            geos={geos}
            mats={mats}
            colors={colors}
            isLead={i === 0}
            isTail={i === CAR_COUNT - 1}
            hasPantograph={i === 1 || i === 3}
            destTex={destTex}
            registerWheel={registerWheel}
            headlightBeamMat={headlightBeamMat}
          />
        ))}
      </group>
    </group>
  )
}
