export type Drive = { throttle: number; steer: number; brake: boolean }
export const idle: Drive = { throttle: 0, steer: 0, brake: false }
export class Input {
  keys = new Set<string>()
  orbit = 0
  dragging = false
  connected = false
  constructor(canvas: HTMLCanvasElement, command: (key: string) => void) {
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (['Space', 'F3', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
        e.preventDefault()
      if (!e.repeat) command(e.code)
      this.keys.add(e.code)
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => this.clear())
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId)
      this.dragging = true
    }
    canvas.onpointermove = (e) => {
      if (this.dragging) this.orbit -= e.movementX * 0.007
    }
    canvas.onlostpointercapture = () => {
      this.dragging = false
    }
  }
  clear() {
    this.keys.clear()
    this.dragging = false
    this.orbit = 0
  }
  read(dt: number): Drive {
    const has = (...codes: string[]) => Number(codes.some((c) => this.keys.has(c)))
    const pad = navigator.getGamepads?.().find((p) => p?.mapping === 'standard')
    this.connected = Boolean(pad)
    const axis = (n: number) => (Math.abs(pad?.axes[n] ?? 0) > 0.12 ? pad!.axes[n] : 0)
    if (axis(2)) this.orbit -= axis(2) * dt * 3
    else if (!this.dragging) this.orbit *= Math.exp(-dt * 5)
    return {
      steer: has('KeyA', 'ArrowLeft') - has('KeyD', 'ArrowRight') || -axis(0),
      throttle:
        has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown') ||
        (pad?.buttons[7]?.value ?? 0) - (pad?.buttons[6]?.value ?? 0),
      brake: Boolean(has('Space') || pad?.buttons[0]?.pressed),
    }
  }
}
