/** Per-frame state shared by the DOM gestures and the 3D scene. Kept out of React on purpose. */
export const rail = {
  pos: 0, vel: 0, target: 0, dragging: false,
  /** px of the last gesture, so a drag never counts as a tap */
  moved: 0,
  count: 1,
  pointer: { x: 0, y: 0 },
  /** 0 = in front of closed doors, 1 = inside */
  enter: 0,
  doors: 0,
  still: false,
}
const FOV_H = 2 * Math.tan((35 * Math.PI) / 360)
/** Where the camera stands, and where the piece moves to, once it is taken out. */
export function framing(p: { hang: string; height: number }, aspect: number, tall: boolean) {
  const top = RAIL_Y + (p.hang === 'tray' ? -0.86 + p.height : 0.04)
  const bottom = p.hang === 'tray' ? RAIL_Y - 0.9 : RAIL_Y - 0.12 - p.height
  // On phones the lower half is the details sheet, so long pieces run on behind it.
  const span = tall ? Math.min(top - bottom, 1.25) : top - bottom
  const view = tall ? Math.max(1, span / 0.36) : Math.max(0.85, span / 0.8)
  return { dist: view / FOV_H, y: tall ? top - 0.375 * view : (top + bottom) / 2 + view * 0.035, x: tall ? 0 : view * aspect * 0.17, z: tall ? 0.35 : 0.8 }
}
export const RAIL_Y = 2.06
export const RAIL_Z = -4.2

export const goTo = (i: number) => {
  rail.target = Math.max(0, Math.min(rail.count - 1, i))
}
