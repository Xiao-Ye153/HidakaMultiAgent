'use client'
import { useEffect, useRef, useState } from 'react'
import Chat from './Chat'

type Note = { id: string; text: string; group: string }
type Model = { id: string; tag: string }

const detect = (k: string) =>
  k.startsWith('sk-ant-') ? 'anthropic' : k.startsWith('sk-or-') ? 'openrouter' : k.startsWith('gsk_') ? 'groq' : k.startsWith('AIza') ? 'gemini' : k.startsWith('sk-') ? 'openai' : ''

export default function Page() {
  const box = useRef<HTMLDivElement>(null)
  const graph = useRef<any>(null)
  const [repo, setRepo] = useState('')
  const [status, setStatus] = useState('')
  const [tab, setTab] = useState('chat')
  const [menu, setMenu] = useState(false)
  const [note, setNote] = useState<Note | null>(null)
  const [provider, setProvider] = useState('openrouter')
  const [key, setKey] = useState('')
  const [models, setModels] = useState<Model[]>([])
  const [find, setFind] = useState('')
  const [notes, setNotes] = useState<Note[]>([])
  const [chats, setChats] = useState<{ id: number; log: string[][] }[]>([])
  const [id, setId] = useState(1)
  const [view, setView] = useState<string | null>(null)
  const [dots, setDots] = useState(false)
  const [model, setModel] = useState('')

  useEffect(() => {
    try {
      setKey(localStorage.getItem('key') || '')
      setModel(localStorage.getItem('model') || '')
      setProvider(localStorage.getItem('provider') || 'openrouter')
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
      resize()
      addEventListener('resize', resize)
    })
    return () => { dead = true; removeEventListener('resize', resize); graph.current?._destructor() }
  }, [])

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('chats') || '[]')
      if (saved.length) { setChats(saved); setId(saved[0].id) }
    } catch {}
  }, [])

  const log = chats.find(c => c.id === id)?.log || []
  const setLog = (next: string[][]) => setChats(all => {
    const out = [{ id, log: next }, ...all.filter(c => c.id !== id)].slice(0, 30)
    try { localStorage.setItem('chats', JSON.stringify(out)) } catch {}
    return out
  })
  const newChat = () => { setId(Date.now()); setTab('chat'); setMenu(false) }
  const remove = () => {
    const out = chats.filter(c => c.id !== id)
    setChats(out); localStorage.setItem('chats', JSON.stringify(out)); setView(null); newChat()
  }
  const codes = chats.flatMap(c => c.log.flatMap(([who, t]) => Array.from(t.matchAll(/```(\w*)\n([\s\S]*?)```/g), m => ({ chat: c.id, title: c.log[0]?.[1] || 'Chat', who, lang: m[1], code: m[2] }))))
  const pages = codes.filter(c => c.lang === 'html').filter((c, i, a) => a.map(x => x.chat).lastIndexOf(c.chat) === i)

  async function load() {
    const name = repo.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, '')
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
      graph.current?.graphData({ nodes: notes, links })
      setStatus(`${notes.length} file, ${links.length} koneksi`)
    } catch (e: any) {
      setStatus(e.message)
    }
  }

  async function connect() {
    setStatus('Mengecek key…')
    setModels([])
    try {
      const res = await fetch('/api/models', { method: 'POST', body: JSON.stringify({ provider, key }) })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      setModels(json.models)
      setStatus(`${json.models.length} model tersedia`)
      localStorage.setItem('key', key)
      localStorage.setItem('provider', provider)
      localStorage.removeItem('model')
      setModel('')
    } catch (e: any) {
      setStatus(e.message)
    }
  }

  return (
    <>
      <div ref={box} className="graph" />
      <header className="bar">
        <button aria-label="Menu" onClick={() => setMenu(true)}>☰</button>
        <button className="pill" onClick={() => setTab('key')}>{model || 'AI bawaan'} ▾</button>
        <button aria-label="Chat baru" onClick={newChat}>✎</button>
      </header>
      {menu && (
        <div className="shade" onClick={() => setMenu(false)}>
          <nav className="drawer">
            <h2>Hidaka</h2>
            <small>Terbaru</small>
            {chats.map(c => <button key={c.id} onClick={() => { setId(c.id); setTab('chat') }}>{c.log[0]?.[1].slice(0, 40)}</button>)}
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

      {tab === 'key' && (
        <section className="glass sheet">
          <small>{status}</small>
          <input type="password" value={key} placeholder="Tempel API key" aria-label="API key"
            onChange={e => { const k = e.target.value.trim(); setKey(k); setProvider(detect(k) || provider) }} />
          <select value={provider} onChange={e => setProvider(e.target.value)} aria-label="Provider">
            <option value="openrouter">OpenRouter</option>
            <option value="anthropic">Claude</option>
            <option value="gemini">Gemini</option>
            <option value="openai">ChatGPT (OpenAI)</option>
            <option value="groq">Groq</option>
          </select>
          <button className="main" onClick={connect}>Hubungkan</button>
          <button onClick={() => { localStorage.removeItem('key'); localStorage.removeItem('model'); setKey(''); setModel(''); setModels([]) }}>Pakai AI bawaan</button>
          {models.length > 0 && <input value={find} onChange={e => setFind(e.target.value)} placeholder="Cari model" />}
          {models.filter(m => m.id.includes(find.toLowerCase())).slice(0, 60).map(m => (
            <button className="row" key={m.id} onClick={() => { setModel(m.id); localStorage.setItem('model', m.id) }}><span>{m.id === model ? '✓ ' : ''}{m.id}</span><b>{m.tag}</b></button>
          ))}
        </section>
      )}
      <main className="chat" style={{ display: tab === 'chat' ? 'flex' : 'none' }}>
        <Chat key={id} notes={notes} log={log} setLog={setLog} onPreview={setView} />
      </main>
      <nav className="tabs">
        {[['chat', 'Chat'], ['proyek', 'Proyek'], ['code', 'Code'], ['artefak', 'Artefak']].map(([t, label]) => (
          <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{label}</button>
        ))}
      </nav>
      {view !== null && (
        <div className="viewer">
          <header>
            <button aria-label="Kembali" onClick={() => { setView(null); setDots(false) }}>←</button>
            <strong>Preview</strong>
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
