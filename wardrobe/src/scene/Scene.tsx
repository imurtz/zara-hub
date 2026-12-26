'use client'
import { useEffect, useMemo, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import { findProduct, useShop } from '@/lib/store'
import { RAIL_Z, framing, rail } from './rail'
import { Rail } from './Rail'
import { Room } from './Room'

const smooth = (t: number) => t * t * (3 - 2 * t)

function CameraRig() {
  const v = useMemo(() => ({ f: 0, x: 0, y: 0, spot: { dist: 3, y: 1.2, z: 0.8 }, look: new THREE.Vector3() }), [])
  useFrame(({ camera, size }, raw) => {
    const dt = Math.min(raw, 0.05), tall = size.width / size.height < 0.85
    const k = rail.still ? 1 : 1 - Math.exp(-3.6 * dt)
    const s = useShop.getState(), p = s.selected ? findProduct(s.selected, s.uploads) : null
    if (p) {
      const to = framing(p, size.width / size.height, tall), j = v.f < 0.02 ? 1 : k
      v.spot.dist += (to.dist - v.spot.dist) * j; v.spot.y += (to.y - v.spot.y) * j; v.spot.z = to.z
    }
    v.f += ((p ? 1 : 0) - v.f) * k
    v.x += (rail.pointer.x - v.x) * k; v.y += (rail.pointer.y - v.y) * k
    const e = smooth(rail.enter), f = smooth(v.f), drift = rail.still ? 0 : 1
    // A phone on its side: step back and look up so the rail clears the toolbar.
    const low = !tall && size.height < 560
    const inZ = RAIL_Z + (tall ? 3.95 : low ? 3.8 : 3.55), inY = tall ? 1.1 : low ? 1.38 : 1.24
    const y = THREE.MathUtils.lerp(THREE.MathUtils.lerp(1.3, inY, e), v.spot.y, f)
    camera.position.set(
      v.x * 0.13 * drift,
      y + v.y * 0.05 * drift,
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(4.55, inZ, e), RAIL_Z + v.spot.z + v.spot.dist, f),
    )
    v.look.set(v.x * 0.04 * drift, y, camera.position.z - 3)
    camera.lookAt(v.look)
  })
  return null
}

function Lights({ shadows }: { shadows: boolean }) {
  const [target] = useState(() => { const o = new THREE.Object3D(); o.position.set(0, 0.9, RAIL_Z - 0.5); return o })
  const [front] = useState(() => { const o = new THREE.Object3D(); o.position.set(0, 1.2, 0); return o })
  return (
    <>
      <ambientLight intensity={0.55} color="#F3EEFF" />
      <primitive object={target} /><primitive object={front} />
      <spotLight position={[1.7, 3.05, RAIL_Z + 3.1]} target={target} angle={0.95} penumbra={0.85} intensity={34} decay={1.7} color="#FFF4E2"
        castShadow={shadows} shadow-mapSize={[1536, 1536]} shadow-bias={-0.0006} shadow-normalBias={0.02} shadow-radius={5} shadow-camera-near={0.6} shadow-camera-far={7} />
      <pointLight position={[-2.4, 2.4, RAIL_Z + 1.4]} intensity={5} decay={1.8} color="#E8E0FF" />
      <spotLight position={[-2.2, 4.2, 5]} target={front} angle={0.75} penumbra={1} intensity={70} decay={1.8} color="#FFF8EC" />
    </>
  )
}

function Warm({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    // Compile shaders behind the closed doors, not during the opening move.
    let live = true
    gl.compileAsync(scene, camera).catch(() => {}).then(() => { if (live) onReady() })
    return () => { live = false }
  }, [gl, scene, camera, onReady])
  return null
}

export default function Scene({ paused, onReady }: { paused: boolean; onReady: () => void }) {
  const [size, setSize] = useState(() => ({ w: innerWidth, h: innerHeight }))
  useEffect(() => {
    const f = () => setSize({ w: innerWidth, h: innerHeight })
    addEventListener('resize', f); return () => removeEventListener('resize', f)
  }, [])
  const small = Math.min(size.w, size.h) < 600
  const top = Math.min(devicePixelRatio, small ? 1.75 : 2)
  const [dpr, setDpr] = useState(Math.min(top, 1.5))
  const [shadows, setShadows] = useState(true)
  // Rounded so small mobile toolbar changes do not redraw the doors.
  const doorWidth = Math.round(THREE.MathUtils.clamp((size.w / size.h) * 2.87 * 0.86, 1.05, 4.6) * 10) / 10
  return (
    <Canvas shadows={shadows ? 'percentage' : false} dpr={dpr} frameloop={paused ? 'never' : 'always'} flat={false}
      camera={{ fov: 35, near: 0.1, far: 30, position: [0, 1.3, 4.55] }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.05 }}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', () => useShop.getState().set({ webgl: false, view: 'grid', selected: null, opened: true }))}>
      <color attach="background" args={['#291638']} />
      <PerformanceMonitor flipflops={3} onIncline={() => setDpr(top)} onDecline={() => setDpr((d) => { if (d <= 1) setShadows(false); return Math.min(d, Math.max(1, d - 0.35)) })} />
      <CameraRig />
      <Lights shadows={shadows} />
      <Environment frames={1} resolution={128}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 1]} rotation-x={Math.PI / 2} scale={[8, 1.2, 1]} color="#FFF9EE" />
        <Lightformer form="rect" intensity={2.2} position={[-5, 1.5, 2]} rotation-y={Math.PI / 2} scale={[3, 4, 1]} color="#D8CBFF" />
        <Lightformer form="rect" intensity={1.6} position={[5, 1, 2]} rotation-y={-Math.PI / 2} scale={[1, 5, 1]} color="#FFB0A6" />
        <Lightformer form="rect" intensity={1} position={[0, 1, 6]} rotation-y={Math.PI} scale={[6, 2, 1]} />
      </Environment>
      <Room doorWidth={doorWidth} shadows={shadows} />
      <Rail shadows={shadows} />
      <Warm onReady={onReady} />
    </Canvas>
  )
}
