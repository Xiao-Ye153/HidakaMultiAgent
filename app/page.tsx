'use client'
import { useEffect, useRef, useState } from 'react'
import Chat from './Chat'
import Settings from './Settings'
import Universe from './Universe'
import Icon from './Icon'
import ModelPicker from './ModelPicker'
import { useOverlay } from './back'

type Note = { id: string; text: string; group: string }

export default function Page() {
  const box = useRef<HTMLDivElement>(null)
  const graph = useRef<any>(null)
  const [repo, setRepo] = useState('')
  const [status, setStatus] = useState('')
  const [tab, setTabState] = useState('chat')
  const [pick, setPick] = useState(false)
  const setTab = (t: string) => {
    if (t === tab && !history.state?.o) return
    history[history.state?.o ? 'replaceState' : 'pushState'](null, '', t === 'chat' ? location.pathname : `#${t || 'otak'}`)
    setTabState(t)
  }
  useEffect(() => {
    const read = () => {
      const h = location.hash.slice(1)
      if (history.state?.o) return
      setTabState(h === 'otak' ? '' : ['proyek', 'code', 'artefak', 'key'].includes(h) ? h : 'chat')
    }
    read()
    addEventListener('popstate', read)
    return () => removeEventListener('popstate', read)
  }, [])
  const [menu, setMenu] = useState(false)
  const [note, setNote] = useState<Note | null>(null)
  const [notes, setNotes] = useState<Note[]>([])
  const [chats, setChats] = useState<{ id: number; log: string[][]; title?: string }[]>([])
  const [id, setId] = useState(1)
  const [view, setView] = useState<string | null>(null)
  const [dots, setDots] = useState(false)
  const [mode, setMode] = useState('blackhole')

  useEffect(() => {
    if (tab === '' && mode === 'jaringan') graph.current?.resumeAnimation()
    else graph.current?.pauseAnimation()
  }, [tab, mode])
  const [model, setModel] = useState('')

  useEffect(() => {
    try {
      setModel(localStorage.getItem('model') || '')
    } catch {}
    let dead = false
    const resize = () => graph.current?.width(innerWidth).height(innerHeight)
    import('3d-force-graph').then(({ default: ForceGraph }) => {
      if (dead || !box.current) return
      graph.current = (ForceGraph as any)()(box.current)
        .backgroundColor('#050b10')
        .nodeAutoColorBy('group')
        .nodeLabel('id')
        .linkOpacity(0.25)
        .onNodeClick((n: Note) => { setNote(n); setTab('note') })
      graph.current.renderer().setPixelRatio(Math.min(devicePixelRatio, 1.5))
      if (data.current) graph.current.graphData(data.current)
      resize()
      addEventListener('resize', resize)
    })
    return () => { dead = true; removeEventListener('resize', resize); graph.current?._destructor() }
  }, [])

  useEffect(() => {
    document.body.classList.toggle('light', localStorage.getItem('light') === '1')
    try {
      const saved = JSON.parse(localStorage.getItem('chats') || '[]')
      if (saved.length) { setChats(saved); setId(saved[0].id) }
    } catch {}
  }, [])

  const log = chats.find(c => c.id === id)?.log || []
  const setLog = (next: string[][]) => setChats(all => {
    const out = [{ ...all.find(c => c.id === id), id, log: next }, ...all.filter(c => c.id !== id)].slice(0, 30)
    try { localStorage.setItem('chats', JSON.stringify(out)) } catch {}
    return out
  })
  const newChat = () => { setId(Date.now()); setTab('chat'); setMenu(false) }
  const remove = () => {
    const out = chats.filter(c => c.id !== id)
    setChats(out); localStorage.setItem('chats', JSON.stringify(out)); setView(null); newChat()
  }
  const [q, setQ] = useState('')
  const titleOf = (c: (typeof chats)[number]) => c.title || c.log[0]?.[1].slice(0, 40) || 'Chat'
  const store = (out: typeof chats) => { setChats(out); localStorage.setItem('chats', JSON.stringify(out)) }
  const codes = chats.flatMap(c => c.log.flatMap(([who, t]) => Array.from(t.matchAll(/```(\w*)[^\n]*\n([\s\S]*?)```/g), m => ({ chat: c.id, title: c.log[0]?.[1] || 'Chat', who, lang: m[1], code: m[2] }))))
  const pages = codes.filter(c => c.lang === 'html').filter((c, i, a) => a.map(x => x.chat).lastIndexOf(c.chat) === i)

  const data = useRef<any>(null)
  useOverlay(view !== null, 'lihat', () => { setView(null); setDots(false) })
  useOverlay(menu, 'menu', () => setMenu(false))
  useOverlay(pick, 'model', () => setPick(false))
  useEffect(() => {
    const saved = localStorage.getItem('repo')
    if (saved) { setRepo(saved); load(saved) }
  }, [])

  async function load(target = repo) {
    const name = target.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, '')
    setStatus('Membaca repo…')
    try {
      const res = await fetch(`https://api.github.com/repos/${name}/git/trees/HEAD?recursive=1`)
      if (!res.ok) throw new Error('Repo tidak ketemu, private, atau kena limit GitHub.')
      const files = (await res.json()).tree
        .filter((f: any) => f.type === 'blob' && /\.(md|tsx?|jsx?|py|css|html)$/.test(f.path) && !f.path.includes('node_modules') && f.size < 100000)
        .slice(0, 150)
      const notes: Note[] = await Promise.all(files.map(async (f: any) => ({
        id: f.path,
        group: f.path.split('/')[0],
        text: await fetch(`https://raw.githubusercontent.com/${name}/HEAD/${encodeURI(f.path)}`).then(r => r.text()),
      })))
      const short = (p: string) => p.split('/').pop()!.replace(/\.\w+$/, '')
      const byName = new Map(notes.map(n => [short(n.id), n.id]))
      const links: { source: string; target: string }[] = []
      notes.forEach(n => {
        for (const m of Array.from(n.text.matchAll(/\[\[([^\]|#]+)|from\s+['"](?:\.|@\/)([^'"]+)['"]/g))) {
          const target = byName.get(short((m[1] || m[2]).trim()))
          if (target && target !== n.id) links.push({ source: n.id, target })
        }
      })
      setNotes(notes)
      data.current = { nodes: notes, links }
      graph.current?.graphData(data.current)
      localStorage.setItem('repo', name)
      setStatus(`${notes.length} file, ${links.length} koneksi`)
    } catch (e: any) {
      setStatus(e.message)
    }
  }

  return (
    <>
      <div ref={box} className="graph" />
      <header className="bar">
        <button aria-label="Menu" onClick={() => setMenu(true)}><Icon n="menu" /></button>
        <button className="pill" onClick={() => setPick(true)}>{model || 'AI bawaan'} ▾</button>
        <button aria-label="Chat baru" onClick={newChat}><Icon n="new" /></button>
      </header>
      {pick && <ModelPicker model={model} setModel={setModel} onClose={() => setPick(false)} onSettings={() => { setTab('key'); setPick(false) }} />}
      {menu && (
        <div className="shade" onClick={() => setMenu(false)}>
          <nav className="drawer">
            <h2>Hidaka</h2>
            <small>Terbaru</small>
            <input value={q} onClick={e => e.stopPropagation()} onChange={e => setQ(e.target.value)} placeholder="Cari chat" />
            {chats.filter(c => (titleOf(c) + JSON.stringify(c.log.map(e => e[1]))).toLowerCase().includes(q.toLowerCase())).map(c => (
              <div className="row" key={c.id}>
                <button onClick={() => { setId(c.id); setTab('chat') }}>{titleOf(c)}</button>
                <span onClick={e => e.stopPropagation()}>
                  <button aria-label="Ganti nama" onClick={() => { const t = prompt('Nama chat', titleOf(c)); if (t) store(chats.map(x => x.id === c.id ? { ...x, title: t } : x)) }}>✎</button>
                  <a aria-label="Ekspor" download="chat.md" href={`data:text/markdown;charset=utf-8,${encodeURIComponent(c.log.filter(e => e[0] !== 'Langkah').map(e => `## ${e[0]}\n${e[1]}`).join('\n\n'))}`}>⤓</a>
                  <button aria-label="Hapus" onClick={() => { if (confirm('Hapus chat ini?')) { store(chats.filter(x => x.id !== c.id)); if (c.id === id) setId(Date.now()) } }}>✕</button>
                </span>
              </div>
            ))}
            <footer>
              <button aria-label="Pengaturan" onClick={() => setTab('key')}>⚙</button>
              <button className="main" onClick={newChat}>✎ Chat baru</button>
            </footer>
          </nav>
        </div>
      )}
      {tab === 'proyek' && (
        <section className="page">
          <h1>Proyek</h1>
          <form onSubmit={e => { e.preventDefault(); load() }}>
            <input value={repo} onChange={e => setRepo(e.target.value)} placeholder="namauser/namarepo (public)" aria-label="Repo GitHub" />
            <button className="main">Muat</button>
          </form>
          <small>{status}</small>
          <button onClick={() => setTab('')}>Lihat otak 3D</button>
          {notes.map(n => <button key={n.id} onClick={() => { setNote(n); setTab('note') }}>{n.id}</button>)}
        </section>
      )}
      {tab === 'code' && (
        <section className="page">
          <h1>Code</h1>
          {!codes.length && <p>Belum ada kode. Minta Hidaka bikin sesuatu di Chat.</p>}
          {codes.map((c, i) => (
            <details key={i}>
              <summary>{c.title.slice(0, 40)} ({c.lang || 'teks'}, {c.who})</summary>
              <button onClick={() => navigator.clipboard.writeText(c.code)}>Salin</button>
              <pre>{c.code}</pre>
            </details>
          ))}
        </section>
      )}
      {tab === 'artefak' && (
        <section className="page">
          <h1>Artefak</h1>
          {!pages.length && <p>Hasil web dari chat muncul di sini.</p>}
          {pages.map((c, i) => (
            <button className="card" key={i} onClick={() => { setId(c.chat); setView(c.code) }}>
              <iframe sandbox="" srcDoc={c.code} tabIndex={-1} title={c.title} />
              <span>{c.title.slice(0, 40)}</span>
            </button>
          ))}
        </section>
      )}

      {tab === 'key' && <Settings model={model} setModel={setModel} onBack={() => setTab('chat')} />}
      {tab === '' && (
        <>
          {mode !== 'jaringan' && <Universe mode={mode} notes={notes} onPick={n => { setNote(n); setTab('note') }} />}
          <div className="modes">{['blackhole', 'galaksi', 'gugusan', 'bola', 'otak', 'matriks', 'jaringan'].map(m => (
            <button key={m} className={m === mode ? 'on' : ''} onClick={() => setMode(m)}>{m}</button>
          ))}</div>
        </>
      )}
      <main className="chat" style={{ display: tab === 'chat' ? 'flex' : 'none' }}>
        <Chat key={id} notes={notes} log={log} setLog={setLog} onPreview={setView} />
      </main>
      <nav className="tabs">
        {[['chat', 'Chat'], ['proyek', 'Proyek'], ['code', 'Code'], ['artefak', 'Artefak']].map(([t, label]) => (
          <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}><Icon n={t} />{label}</button>
        ))}
      </nav>
      {view !== null && (
        <div className="viewer">
          <header>
            <button aria-label="Kembali" onClick={() => { setView(null); setDots(false) }}>←</button>
            <strong>Artefak</strong>
            <button aria-label="Opsi" onClick={() => setDots(!dots)}>⋮</button>
          </header>
          {dots && (
            <div className="glass pop">
              <button onClick={() => { setView(null); setDots(false); setTab('chat') }}>Buka chat</button>
              <button onClick={() => { navigator.clipboard.writeText(view); setDots(false) }}>Salin kode</button>
              <a download="hidaka.html" href={`data:application/octet-stream;charset=utf-8,${encodeURIComponent(view)}`}>Unduh HTML</a>
              <button className="danger" onClick={() => { setDots(false); if (confirm('Hapus chat ini?')) remove() }}>Hapus</button>
            </div>
          )}
          <iframe title="Preview" sandbox="allow-scripts" srcDoc={view} />
        </div>
      )}
      {tab === 'note' && note && (
        <section className="glass sheet">
          <strong>{note.id}</strong>
          <pre>{note.text.slice(0, 8000)}</pre>
        </section>
      )}

    </>
  )
}
