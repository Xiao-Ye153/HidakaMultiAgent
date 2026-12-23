'use client'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'

type Note = { id: string; text: string; group: string }
const N = 45000
const R = Math.random, TAU = Math.PI * 2, gauss = () => (R() + R() + R() - 1.5) / 1.5

function shape(mode: string, i: number): [number, number, number, number] {
  const t = R() * TAU, u = R(), q = Math.acos(2 * R() - 1), k = i / N
  const ball = (r: number, x = 0, y = 0, z = 0, h = 0.6): [number, number, number, number] => [x + r * Math.sin(q) * Math.cos(t), y + r * Math.cos(q), z + r * Math.sin(q) * Math.sin(t), h]
  if (mode === 'blackhole') {
    if (k < 0.55) { const r = 0.62 + Math.pow(u, 2.2) * 2.1; return [Math.cos(t) * r, gauss() * 0.04, Math.sin(t) * r, 0.09 + u * 0.03] }
    if (k < 0.72) { const r = 0.6 + Math.abs(gauss()) * 0.16; return [Math.cos(t) * r, Math.sin(t) * r, gauss() * 0.05, 1.1] }
    if (k < 0.9) { const y = gauss() * 3, w = 0.03 + Math.abs(y) * 0.14; return [Math.cos(t) * w * u, y, Math.sin(t) * w * u, 0.6] }
    return ball(1.4 + u * 2.5, 0, 0, 0, 0.11)
  }
  if (mode === 'galaksi') { if (k < 0.2) return ball(Math.abs(gauss()) * 0.4, 0, 0, 0, 0.11); const r = Math.pow(u, 0.6) * 2.4, a = (i % 4) * (TAU / 4) + r * 2.6 + gauss() * 0.35; return [Math.cos(a) * r, gauss() * 0.12, Math.sin(a) * r, 0.55 + u * 0.2] }
  if (mode === 'gugusan') { const g = i % 7, a = g * 2.4; return ball(Math.pow(u, 1.8) * 0.8, Math.cos(a) * 1.3, Math.sin(g * 1.9), Math.sin(a) * 1.3, g / 7) }
  if (mode === 'bola') { if (k < 0.75) return ball(1.35, 0, 0, 0, 0.58); const r = 1.6 + (i % 4) * 0.22; return [Math.cos(t) * r, -1.45, Math.sin(t) * r, 0.55] }
  if (mode === 'otak') {
    if (k < 0.14) { const y = -0.3 - u * 1.9; return [Math.cos(t) * 0.09, y, Math.sin(t) * 0.09 - u * 0.25 + (Math.sin(y * 28) > 0.7 ? 0.1 : 0), 0.52] }
    const w = 1 + Math.sin(t * 9) * Math.sin(q * 11) * 0.1, x = Math.sin(q) * Math.cos(t) * 0.95 * w
    return [x + Math.sign(x) * 0.07, Math.cos(q) * 0.75 * w + 0.45, Math.sin(q) * Math.sin(t) * 1.15 * w, 0.52 + u * 0.08]
  }
  const row = Math.floor(R() * 22), col = Math.floor(R() * 14)
  return [(col / 13 - 0.5) * 2.4 + gauss() * 0.02, (row / 21 - 0.5) * 3.8 + gauss() * 0.02, 0, row / 22]
}

export default function Universe({ mode, notes, onPick }: { mode: string; notes: Note[]; onPick: (n: Note) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const apply = useRef<(m: string) => void>(() => {})
  const current = useRef(mode)
  current.current = mode

  useEffect(() => {
    const el = box.current!, w = el.clientWidth, h = el.clientHeight
    const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(w, h); el.appendChild(renderer.domElement)
    const overlay = document.createElement('canvas'), ink = overlay.getContext('2d')!, dpr = Math.min(devicePixelRatio, 2)
    overlay.width = w * dpr; overlay.height = h * dpr
    overlay.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
    el.appendChild(overlay); ink.scale(dpr, dpr)
    let hits: { x: number; y: number; w: number; h: number; i: number }[] = []
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 100)
    camera.position.set(0, 1, 5.2)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 1.5; controls.maxDistance = 12
    controls.autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches; controls.autoRotateSpeed = 0.5
    const composer = new EffectComposer(renderer)
    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 1.1, 0.7, 0.05))

    const geo = new THREE.BufferGeometry()
    const from = new THREE.BufferAttribute(new Float32Array(N * 4), 4), to = new THREE.BufferAttribute(new Float32Array(N * 4), 4)
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3))
    geo.setAttribute('a', from); geo.setAttribute('b', to)
    geo.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: N }, R), 1))
    const uni = { time: { value: 0 }, mixv: { value: 1 }, swirl: { value: 0 } }
    const mat = new THREE.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 a,b;attribute float seed;uniform float time,mixv,swirl;varying vec3 c;
        void main(){float m=smoothstep(0.,1.,clamp(mixv*1.5-seed*.5,0.,1.));vec4 p=mix(a,b,m);
        float r=length(p.xz),s=swirl*time/(r+.35);p.xz=mat2(cos(s),-sin(s),sin(s),cos(s))*p.xz;
        p.xyz+=sin(time*.8+seed*40.)*.012+sin(m*3.1416)*(seed-.5)*1.2;
        c=clamp(abs(mod(p.w*6.+vec3(0,4,2),6.)-3.)-1.,0.,1.)*.75+.25;c*=.45+.4*sin(time*2.+seed*90.)*sin(seed*17.)+.2;
        vec4 v=modelViewMatrix*vec4(p.xyz,1.);if(b.w>1.){float g=time*.6/r;vec3 o=mix(a.xyz,mat3(cos(g),sin(g),0,-sin(g),cos(g),0,0,0,1)*b.xyz,m);v=modelViewMatrix*vec4(0,0,0,1)+vec4(o,0);}gl_PointSize=(seed>.985?34.:9.+seed*8.)/-v.z;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec3 c;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(c,pow(1.-d*2.,1.6)*.8);}`,
    })
    const cloud = new THREE.Points(geo, mat); cloud.frustumCulled = false; scene.add(cloud)

    const sky = new THREE.BufferGeometry()
    sky.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 15000 }, () => gauss() * 30), 3))
    scene.add(new THREE.Points(sky, new THREE.PointsMaterial({ size: 0.05, color: 0x8899bb })))
    const hole = new THREE.Mesh(new THREE.SphereGeometry(0.55, 48, 48), new THREE.MeshBasicMaterial({ color: 0x000000 }))
    const flare = new THREE.Mesh(new THREE.PlaneGeometry(12, 0.012), new THREE.MeshBasicMaterial({ color: 0xffdca8, side: THREE.DoubleSide }))
    scene.add(hole, flare)

    const groups = Array.from(new Set(notes.map(n => n.group)))
    const spots = notes.map((_, i) => { const y = 1 - (2 * (i + 0.5)) / notes.length, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(1.75) })
    const files = new THREE.Group()
    spots.forEach((p, i) => {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL((groups.indexOf(notes[i].group) * 0.17) % 1, 0.9, 0.7) }))
      dot.position.copy(p); files.add(dot)
    })
    const beams = new THREE.BufferGeometry().setFromPoints(spots.flatMap(p => [new THREE.Vector3(), p]))
    files.add(new THREE.LineSegments(beams, new THREE.LineBasicMaterial({ color: 0x6688aa, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending })))
    scene.add(files)

    apply.current = (m: string) => {
      const a = from.array as Float32Array, b = to.array as Float32Array, k = uni.mixv.value
      for (let i = 0; i < N * 4; i++) a[i] += (b[i] - a[i]) * k
      for (let i = 0; i < N; i++) b.set(shape(m, i), i * 4)
      from.needsUpdate = to.needsUpdate = true; uni.mixv.value = 0
      uni.swirl.value = m === 'blackhole' ? 0.5 : m === 'galaksi' ? 0.08 : 0
      hole.visible = flare.visible = m === 'blackhole'
      controls.autoRotate = m !== 'matriks'
      camera.position.set(0, m === 'galaksi' ? 3 : m === 'blackhole' ? 0.9 : 0, m === 'galaksi' ? 4 : 5.2)
    }
    apply.current(current.current)

    let downX = 0, downY = 0
    const down = (e: PointerEvent) => { downX = e.clientX; downY = e.clientY }
    const up = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return
      const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
      const hit = hits.find(t => x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h)
      if (hit) onPick(notes[hit.i])
    }
    const labels = () => {
      ink.clearRect(0, 0, w, h); ink.font = '12px sans-serif'; ink.lineWidth = 1; hits = []
      const used: number[][] = [[], []]
      const seen = spots.map((p, i) => { const v = p.clone().project(camera); return { i, x: (v.x + 1) * w / 2, y: (1 - v.y) * h / 2, z: v.z } })
        .filter(o => o.z < 1 && o.x > 0 && o.x < w && o.y > 0 && o.y < h).sort((a, b) => a.z - b.z)
      for (const o of seen) {
        hits.push({ x: o.x - 14, y: o.y - 14, w: 28, h: 28, i: o.i })
        const side = o.x < w / 2 ? 0 : 1, y = Math.round(o.y / 26) * 26
        if (y < 76 || y > h - 140 || used[side].includes(y) || used[side].length >= 8) continue
        used[side].push(y)
        const full = notes[o.i].id.split('/').pop()!, name = full.length > 20 ? full.slice(0, 18) + '…' : full
        const tw = ink.measureText(name).width + 14, bx = side ? w - tw - 6 : 6, edge = side ? bx : bx + tw
        const color = `hsl(${(groups.indexOf(notes[o.i].group) * 61) % 360},90%,72%)`
        ink.strokeStyle = color; ink.globalAlpha = 0.65
        ink.beginPath(); ink.moveTo(o.x, o.y); ink.lineTo(edge + (side ? -14 : 14), y); ink.lineTo(edge, y); ink.stroke()
        ink.beginPath(); ink.arc(o.x, o.y, 4, 0, TAU); ink.stroke(); ink.globalAlpha = 1
        ink.fillStyle = '#07121ccc'; ink.fillRect(bx, y - 11, tw, 22); ink.strokeRect(bx, y - 11, tw, 22)
        ink.fillStyle = '#eaf6ff'; ink.fillText(name, bx + 7, y + 4)
        hits.unshift({ x: bx, y: y - 13, w: tw, h: 26, i: o.i })
      }
    }
    renderer.domElement.addEventListener('pointerdown', down)
    renderer.domElement.addEventListener('pointerup', up)

    const clock = new THREE.Clock()
    renderer.setAnimationLoop(() => {
      const dt = clock.getDelta()
      uni.time.value += dt; uni.mixv.value = Math.min(1, uni.mixv.value + dt * 0.55)
      flare.quaternion.copy(camera.quaternion); flare.position.copy(camera.position).normalize().multiplyScalar(-0.6)
      controls.update(); composer.render(); labels()
    })
    return () => {
      renderer.setAnimationLoop(null); controls.dispose(); composer.dispose()
      scene.traverse((o: any) => { o.geometry?.dispose(); o.material?.dispose() })
      renderer.dispose(); renderer.domElement.remove(); overlay.remove()
    }
  }, [notes])

  useEffect(() => { apply.current(mode) }, [mode])

  return <div ref={box} className="universe" />
}
