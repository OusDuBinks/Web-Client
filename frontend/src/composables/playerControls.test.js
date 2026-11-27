import { createApp, h } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { playerControls } from './playerControls.js'

describe('playerControls movement', () => {
  let app
  let container

  const mountControls = (options = {}) => {
    const onMove = options.onMove ?? vi.fn()

    container = document.createElement('div')
    document.body.appendChild(container)
    app = createApp({
      setup() {
        playerControls({ onMove, onBomb: vi.fn(), ...options })
        return () => h('div')
      },
    })
    app.mount(container)

    return { onMove }
  }

  const keyEvent = (type, key) => new KeyboardEvent(type, { key, bubbles: true, cancelable: true })

  afterEach(() => {
    app?.unmount()
    container?.remove()
    vi.useRealTimers()
    vi.restoreAllMocks()
    app = null
    container = null
  })

  it('moves once on a short press', () => {
    vi.useFakeTimers()
    const { onMove } = mountControls()

    window.dispatchEvent(keyEvent('keydown', 'ArrowRight'))
    window.dispatchEvent(keyEvent('keyup', 'ArrowRight'))
    vi.advanceTimersByTime(500)

    expect(onMove).toHaveBeenCalledTimes(1)
  })

  it('waits 250 ms before repeating, then repeats at repeatMs', () => {
    vi.useFakeTimers()
    const { onMove } = mountControls({ repeatMs: 140 })

    window.dispatchEvent(keyEvent('keydown', 'ArrowRight'))
    expect(onMove).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(249)
    expect(onMove).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(1)
    expect(onMove).toHaveBeenCalledTimes(2)

    vi.advanceTimersByTime(140)
    expect(onMove).toHaveBeenCalledTimes(3)
  })

  it('stops repeating immediately when released', () => {
    vi.useFakeTimers()
    const { onMove } = mountControls()

    window.dispatchEvent(keyEvent('keydown', 'ArrowRight'))
    vi.advanceTimersByTime(250)
    window.dispatchEvent(keyEvent('keyup', 'ArrowRight'))
    vi.advanceTimersByTime(500)

    expect(onMove).toHaveBeenCalledTimes(2)
  })

  it('clears pressed directions and timers on window blur', () => {
    vi.useFakeTimers()
    const { onMove } = mountControls()

    window.dispatchEvent(keyEvent('keydown', 'ArrowRight'))
    window.dispatchEvent(new Event('blur'))
    vi.advanceTimersByTime(500)
    expect(onMove).toHaveBeenCalledTimes(1)

    window.dispatchEvent(keyEvent('keydown', 'ArrowDown'))
    expect(onMove).toHaveBeenCalledTimes(2)
  })

  it('removes listeners and clears timers when unmounted', () => {
    vi.useFakeTimers()
    const removeListener = vi.spyOn(window, 'removeEventListener')
    const { onMove } = mountControls()

    window.dispatchEvent(keyEvent('keydown', 'ArrowRight'))
    app.unmount()
    app = null
    vi.advanceTimersByTime(500)
    window.dispatchEvent(keyEvent('keydown', 'ArrowDown'))

    expect(onMove).toHaveBeenCalledTimes(1)
    expect(removeListener).toHaveBeenCalledWith('keydown', expect.any(Function))
    expect(removeListener).toHaveBeenCalledWith('keyup', expect.any(Function))
    expect(removeListener).toHaveBeenCalledWith('blur', expect.any(Function))
  })

  it('starts the repeat delay again when changing direction while held', () => {
    vi.useFakeTimers()
    const { onMove } = mountControls()

    window.dispatchEvent(keyEvent('keydown', 'ArrowRight'))
    vi.advanceTimersByTime(100)
    window.dispatchEvent(keyEvent('keydown', 'ArrowDown'))
    expect(onMove.mock.calls).toEqual([['RIGHT'], ['DOWN']])

    vi.advanceTimersByTime(249)
    expect(onMove).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(1)
    expect(onMove.mock.calls[2]).toEqual(['DOWN'])
  })
})
