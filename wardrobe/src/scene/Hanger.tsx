import { useMemo } from 'react'
import * as THREE from 'three'
import type { Hang } from '@/lib/types'

export const chrome = new THREE.MeshStandardMaterial({ color: '#D5DBE1', metalness: 1, roughness: 0.14, envMapIntensity: 1.5 })
const shelf = new THREE.MeshPhysicalMaterial({ color: '#F5F2E9', roughness: 0.35, clearcoat: 0.6 })

const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
const tube = (pts: THREE.Vector3[], r: number, seg = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 8)

/** Hook that sits over the rail. The rail centre is the origin, which is also the pivot of the swing. */
const hookGeo = tube([v(-0.026, -0.012), v(-0.027, 0.012), v(0, 0.03), v(0.027, 0.01), v(0.02, -0.022), v(0, -0.05), v(0, -0.1)], 0.0042)
const shoulders = tube([v(-0.19, -0.185), v(-0.17, -0.168), v(-0.08, -0.125), v(0, -0.1), v(0.08, -0.125), v(0.17, -0.168), v(0.19, -0.185)], 0.0085, 60)
const bar = tube([v(-0.17, -0.12), v(0, -0.118), v(0.17, -0.12)], 0.006)
const clip = new THREE.BoxGeometry(0.026, 0.05, 0.03)
const ring = new THREE.TorusGeometry(0.03, 0.005, 10, 40)

export function Hanger({ type, width }: { type: Hang; width: number }) {
  const rod = useMemo(() => new THREE.CylinderGeometry(0.004, 0.004, 0.86, 8), [])
  const clipX = Math.min(0.15, width * 0.3)
  return (
    <group dispose={null}>
      {type !== 'tray' && <mesh geometry={hookGeo} material={chrome} castShadow />}
      {type === 'shoulder' && <mesh geometry={shoulders} material={chrome} castShadow />}
      {type === 'clip' && (
        <>
          <mesh geometry={bar} material={chrome} castShadow />
          <mesh geometry={clip} material={chrome} position={[-clipX, -0.14, 0.012]} castShadow />
          <mesh geometry={clip} material={chrome} position={[clipX, -0.14, 0.012]} castShadow />
        </>
      )}
      {type === 'hook' && <mesh geometry={ring} material={chrome} position={[0, -0.128, 0]} castShadow />}
      {type === 'tray' && (
        <>
          <mesh geometry={rod} material={chrome} position={[-width / 2 - 0.03, -0.43, 0]} castShadow />
          <mesh geometry={rod} material={chrome} position={[width / 2 + 0.03, -0.43, 0]} castShadow />
          <mesh material={shelf} position={[0, -0.87, 0]} castShadow receiveShadow>
            <boxGeometry args={[width + 0.1, 0.018, 0.2]} />
          </mesh>
        </>
      )}
    </group>
  )
}
