export type Drive = { throttle: number; steer: number; brake: boolean; handbrake?: boolean }
export const idle: Drive = { throttle: 0, steer: 0, brake: false }
export const bindings: Record<string, string> = {
  KeyW: 'Forward',
  KeyS: 'Back',
  KeyA: 'Left',
  KeyD: 'Right',
  KeyF: 'Enter / exit',
  KeyE: 'Interact',
  KeyH: 'Horn',
  KeyL: 'Lights',
  KeyT: 'Radio',
  KeyR: 'Recover',
  KeyM: 'Map',
  KeyP: 'Photo',
  KeyJ: 'Jobs',
  Space: 'Jump / handbrake',
  ShiftLeft: 'Sprint',
  ControlLeft: 'Walk',
}
export class Input {
  keys = new Set<string>()
  remap: Record<string, string> = {}
  binding = ''
  orbit = 0
  pitch = 0
  dragging = false
  onFoot = false
  connected = false
  sensitivity = 1
  invert = false
  mouseAim = false
  gamepad = true
  sprint = false
  fire = false
  aiming = false
  private last = new Set<number>()
  private held = new Map<string, string>()
  constructor(
    canvas: HTMLCanvasElement,
    private command: (key: string) => void,
  ) {
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.altKey) return
      if (this.binding) {
        e.preventDefault()
        if (e.code !== 'Escape') {
          const old = this.remap[this.binding] || this.binding
          const other = Object.keys(bindings).find((b) => (this.remap[b] || b) === e.code)
          if (other) this.remap[other] = old
          this.remap[this.binding] = e.code
        }
        this.binding = ''
        command('bound')
        return
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
        if (e.code !== 'Escape' && e.code !== 'F3') return
        e.target.blur()
      }
      const code =
        Object.keys(this.remap).find((b) => this.remap[b] === e.code) ??
        (this.remap[e.code] ? '' : e.code)
      if (['Space', 'F3', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code))
        e.preventDefault()
      if (e.repeat) return
      this.held.set(e.code, code)
      this.keys.add(code)
      command(code)
    })
    window.addEventListener('keyup', (e) => {
      this.keys.delete(this.held.get(e.code) || e.code)
      this.held.delete(e.code)
    })
    window.addEventListener('blur', () => this.clear())
    canvas.oncontextmenu = (e) => e.preventDefault()
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId)
      this.dragging = true
      if (e.button === 2) this.mouseAim = true
      if (e.button === 0 && this.onFoot) this.keys.add('Attack')
    }
    canvas.onpointermove = (e) => {
      if (this.dragging || document.pointerLockElement === canvas) {
        this.orbit -= e.movementX * 0.005 * this.sensitivity
        this.pitch = Math.max(
          -0.6,
          Math.min(0.85, this.pitch - e.movementY * 0.004 * this.sensitivity * (this.invert ? -1 : 1)),
        )
      }
    }
    canvas.onpointerup = (e) => {
      if (e.button === 2) this.mouseAim = false
      if (e.button === 0) this.keys.delete('Attack')
    }
    canvas.onlostpointercapture = () => {
      this.dragging = this.mouseAim = false
      this.keys.delete('Attack')
    }
  }
  clear() {
    this.keys.clear()
    this.held.clear()
    this.dragging = this.mouseAim = false
    this.orbit = this.pitch = 0
  }
  read(dt: number): Drive {
    const has = (...codes: string[]) => Number(codes.some((c) => this.keys.has(c)))
    const pad = this.gamepad ? navigator.getGamepads?.().find((p) => p?.mapping === 'standard') : null
    this.connected = Boolean(pad)
    const axis = (n: number) => (Math.abs(pad?.axes[n] ?? 0) > 0.14 ? pad!.axes[n] : 0)
    const btn = (i: number) => Boolean(pad?.buttons[i]?.pressed)
    const actions: Record<number, string> = {
      0: 'Space',
      1: 'KeyR',
      2: 'KeyE',
      3: 'KeyF',
      4: 'KeyT',
      5: 'KeyH',
      8: 'KeyM',
      9: 'Escape',
      12: 'KeyJ',
      13: 'KeyL',
      14: 'Digit1',
      15: 'Digit2',
    }
    for (const [index, code] of Object.entries(actions)) {
      const i = Number(index)
      if (btn(i) && !this.last.has(i)) this.command(code)
      if (btn(i)) this.last.add(i)
      else this.last.delete(i)
    }
    if (axis(2)) this.orbit -= axis(2) * dt * 3 * this.sensitivity
    else if (!this.dragging && !this.onFoot) this.orbit *= Math.exp(-dt * 4)
    if (axis(3))
      this.pitch = Math.max(-0.6, Math.min(0.85, this.pitch - axis(3) * dt * (this.invert ? -1 : 1)))
    else if (!this.dragging && !this.onFoot) this.pitch *= Math.exp(-dt * 3)
    this.sprint = !!has('ShiftLeft', 'ShiftRight') || btn(10)
    this.fire = !!has('Attack', 'KeyQ') || btn(7)
    this.aiming = this.mouseAim || btn(6)
    return {
      steer: has('KeyA', 'ArrowLeft') - has('KeyD', 'ArrowRight') || -axis(0),
      throttle:
        has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown') ||
        (this.onFoot ? -axis(1) : (pad?.buttons[7]?.value ?? 0) - (pad?.buttons[6]?.value ?? 0)),
      brake: !!has('KeyB') || btn(1),
      handbrake: !!has('Space') || btn(0),
    }
  }
}
