'use client'
import { useEffect, useRef } from 'react'

type Note = { id: string; text: string; group: string }
type P = [number, number, number]
const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }

function place(mode: string, i: number, total: number, g: number): P {
  const a = rnd(i, 1), b = rnd(i, 2), c = rnd(i, 3), t = a * Math.PI * 2
  if (mode === 'blackhole') {
    if (i % 4 === 0) { const y = (b - 0.5) * 2.6, w = 0.04 + Math.abs(y) * 0.14; return [Math.cos(t) * w, y, Math.sin(t) * w] }
    const r = 0.34 + b * b * 0.9
    return [Math.cos(t) * r, (c - 0.5) * 0.06, Math.sin(t) * r]
  }
  if (mode === 'galaksi') { const r = Math.pow(b, 0.7) * 1.2, s = (i % 3) * 2.094 + r * 4 + c * 0.6; return [Math.cos(s) * r, (a - 0.5) * 0.12 * (1.3 - r), Math.sin(s) * r] }
  if (mode === 'gugusan') { const h = g * 2.4, r = Math.pow(c, 1.6) * 0.45, q = Math.acos(2 * b - 1); return [Math.cos(h) * 0.6 + r * Math.sin(q) * Math.cos(t), Math.sin(g * 1.7) * 0.5 + r * Math.cos(q), Math.sin(h) * 0.6 + r * Math.sin(q) * Math.sin(t)] }
  if (mode === 'bola') { const y = 1 - (2 * (i + 0.5)) / total, r = Math.sqrt(1 - y * y), s = i * 2.39996; return [Math.cos(s) * r * 0.85, y * 0.85, Math.sin(s) * r * 0.85] }
  if (mode === 'otak') {
    if (i % 6 === 0) return [Math.cos(t) * 0.07, 0.25 + b * 0.95, Math.sin(t) * 0.07 - 0.1 * b]
    const q = Math.acos(2 * b - 1), w = 1 + Math.sin(t * 7) * Math.sin(q * 9) * 0.09, x = Math.sin(q) * Math.cos(t) * 0.62 * w
    return [x + (x > 0 ? 0.05 : -0.05), Math.cos(q) * 0.48 * w - 0.3, Math.sin(q) * Math.sin(t) * 0.75 * w]
  }
  const row = Math.floor(i / 24)
  return [((i % 24) / 23 - 0.5) * 1.8, (row / Math.max(1, Math.ceil(total / 24) - 1) - 0.5) * 2, 0]
}

export default function Universe({ mode, notes, onPick }: { mode: string; notes: Note[]; onPick: (n: Note) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const state = useRef({ pos: [] as P[], yaw: 0, down: 0, moved: 0, hit: [] as [number, number, Note][] })

  useEffect(() => {
    const cv = ref.current!, cx = cv.getContext('2d')!, st = state.current
    const groups = Array.from(new Set(notes.map(n => n.group)))
    const total = Math.max(900, notes.length)
    const target = Array.from({ length: total }, (_, i) => place(mode, i, total, i < notes.length ? groups.indexOf(notes[i].group) : i % 6))
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    const draw = () => {
      const d = Math.min(devicePixelRatio, 1.5), w = cv.clientWidth, h = cv.clientHeight
      if (cv.width !== Math.round(w * d)) { cv.width = w * d; cv.height = h * d }
      cx.setTransform(d, 0, 0, d, 0, 0)
      cx.globalCompositeOperation = 'source-over'; cx.fillStyle = '#03060a'; cx.fillRect(0, 0, w, h)
      cx.globalCompositeOperation = 'lighter'
      if (!still && !st.down && mode !== 'matriks') st.yaw += 0.003
      const yaw = mode === 'matriks' ? 0 : st.yaw, tilt = mode === 'galaksi' ? 0.5 : mode === 'blackhole' ? 0.18 : 0, S = w * 0.4
      st.hit = []
      target.forEach((to, i) => {
        const p = (st.pos[i] ||= [0, 0, 0])
        for (let k = 0; k < 3; k++) p[k] += (to[k] - p[k]) * (still ? 1 : 0.06)
        const x = p[0] * Math.cos(yaw) - p[2] * Math.sin(yaw), z = p[0] * Math.sin(yaw) + p[2] * Math.cos(yaw)
        const y = p[1] * Math.cos(tilt) - z * Math.sin(tilt), z2 = p[1] * Math.sin(tilt) + z * Math.cos(tilt)
        const f = 3 / (3 + z2), sx = w / 2 + x * S * f, sy = h / 2 + y * S * f, file = i < notes.length
        const hue = mode === 'blackhole' ? 38 : mode === 'otak' ? 190 : mode === 'galaksi' || mode === 'bola' ? 210 : (i < notes.length ? groups.indexOf(notes[i].group) : i % 6) * 67
        cx.fillStyle = `hsla(${hue},80%,${file ? 70 : 62}%,${file ? 0.95 : 0.45})`
        const s = (file ? 4.5 : 1.4) * f
        cx.fillRect(sx - s / 2, sy - s / 2, s, s)
        if (file) st.hit.push([sx, sy, notes[i]])
      })
      if (mode === 'blackhole') {
        const R = S * 0.27, glow = cx.createRadialGradient(w / 2, h / 2, R * 0.9, w / 2, h / 2, R * 2.4)
        glow.addColorStop(0, '#ffd48add'); glow.addColorStop(0.25, '#ff9d2e55'); glow.addColorStop(1, '#0000')
        cx.fillStyle = glow; cx.fillRect(0, 0, w, h)
        cx.globalCompositeOperation = 'source-over'; cx.fillStyle = '#000'
        cx.beginPath(); cx.arc(w / 2, h / 2, R, 0, 7); cx.fill()
        cx.fillStyle = '#ffe2b0'; cx.fillRect(0, h / 2 - 1, w, 2)
      }
      frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [mode, notes])

  return (
    <canvas ref={ref} className="universe"
      onPointerDown={e => { state.current.down = e.clientX || 1; state.current.moved = 0 }}
      onPointerMove={e => { const st = state.current; if (!st.down) return; const dx = e.clientX - st.down; st.yaw += dx * 0.008; st.moved += Math.abs(dx); st.down = e.clientX }}
      onPointerCancel={() => { state.current.down = 0 }}
      onPointerUp={e => {
        const st = state.current; st.down = 0
        if (st.moved > 8) return
        const r = e.currentTarget.getBoundingClientRect()
        const near = st.hit.find(([x, y]) => Math.hypot(x - e.clientX + r.left, y - e.clientY + r.top) < 16)
        if (near) onPick(near[2])
      }} />
  )
}
