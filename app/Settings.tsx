'use client'
import { useEffect, useState } from 'react'
import { BASE } from '../lib/providers'

const main: [string, string][] = [['anthropic', 'Claude'], ['gemini', 'Gemini'], ['openai', 'OpenAI'], ['other', 'Lainnya']]
const get = (k: string, d = '') => (typeof window === 'undefined' ? d : localStorage.getItem(k) ?? d)

export default function Settings({ model, setModel, onBack }: { model: string; setModel: (m: string) => void; onBack: () => void }) {
  const [provider, setProvider] = useState('gemini')
  const [key, setKey] = useState('')
  const [base, setBase] = useState('')
  const [models, setModels] = useState<{ id: string; tag: string }[]>([])
  const [find, setFind] = useState('')
  const [info, setInfo] = useState('')
  const [about, setAbout] = useState('')
  const [tone, setTone] = useState('santai')
  const [memory, setMemory] = useState(true)
  const other = !['anthropic', 'gemini', 'openai'].includes(provider)

  useEffect(() => {
    setProvider(get('provider', 'gemini')); setKey(get('key')); setBase(get('base'))
    setAbout(get('about')); setTone(get('tone', 'santai')); setMemory(get('memory', '1') === '1')
  }, [])
  const keep = (k: string, v: string) => localStorage.setItem(k, v)

  async function save() {
    setInfo('Mengecek key…'); setModels([])
    try {
      const res = await fetch('/api/models', { method: 'POST', body: JSON.stringify({ provider, key, base }) })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      keep('provider', provider); keep('key', key); keep('base', base); localStorage.removeItem('model'); setModel('')
      setModels(json.models); setInfo(`${json.models.length} model. Ketuk satu buat dipakai.`)
    } catch (e: any) { setInfo(e.message) }
  }

  return (
    <div className="settings">
      <header><button aria-label="Kembali" onClick={onBack}>‹</button><h2>Pengaturan</h2></header>
      <section>
        <div className="seg">
          {main.map(([id, label]) => (
            <button key={id} className={(id === 'other' ? other : provider === id) ? 'on' : ''} onClick={() => setProvider(id === 'other' ? 'openrouter' : id)}>{label}</button>
          ))}
        </div>
        {other && <div className="chips">{[...Object.keys(BASE).filter(p => p !== 'openai'), 'custom'].map(p => (
          <button key={p} className={provider === p ? 'on' : ''} onClick={() => setProvider(p)}>{p}</button>
        ))}</div>}
        {provider === 'custom' && <input value={base} onChange={e => setBase(e.target.value)} placeholder="https://…/v1" aria-label="URL API" />}
        <p>Key disimpan di HP ini, tidak dienkripsi.</p>
        <div className="line"><input type="password" value={key} onChange={e => setKey(e.target.value.trim())} placeholder="API key" aria-label="API key" /><button className="save" onClick={save}>Simpan</button></div>
        <small>{info}</small>
      </section>
      <h3>AI</h3>
      <section>
        <div className="item">Model<span>{model || 'AI bawaan'}</span></div>
        {models.length > 0 && <input value={find} onChange={e => setFind(e.target.value)} placeholder="Cari model" />}
        {models.filter(m => m.id.toLowerCase().includes(find.toLowerCase())).slice(0, 50).map(m => (
          <button className="item" key={m.id} onClick={() => { setModel(m.id); keep('model', m.id) }}>{model === m.id ? '✓ ' : ''}{m.id}<span>{m.tag}</span></button>
        ))}
        <button className="item" onClick={() => { localStorage.removeItem('key'); localStorage.removeItem('model'); setKey(''); setModel(''); setModels([]) }}>Pakai AI bawaan</button>
        <label className="item">Gaya bicara
          <select value={tone} onChange={e => { setTone(e.target.value); keep('tone', e.target.value) }}><option>santai</option><option>formal</option><option>singkat</option></select>
        </label>
        <textarea rows={3} value={about} onChange={e => { setAbout(e.target.value); keep('about', e.target.value) }} placeholder="Ceritakan tentang kamu (stack, kebiasaan)" />
      </section>
      <h3>Lainnya</h3>
      <section>
        {[['search', 'Pencarian web (Gemini saja)'], ['light', 'Tema terang']].map(([k, label]) => (
          <label className="item" key={k}>{label}<input type="checkbox" role="switch" defaultChecked={get(k) === '1'} onChange={e => { keep(k, e.target.checked ? '1' : '0'); if (k === 'light') document.body.classList.toggle('light', e.target.checked) }} /></label>
        ))}
        <p>Ketik /ingat diikuti catatan di chat biar Hidaka mengingatnya.</p>
      </section>
      <h3>Memori dan riwayat</h3>
      <section>
        <label className="item">Pakai memori repo<input type="checkbox" role="switch" checked={memory} onChange={e => { setMemory(e.target.checked); keep('memory', e.target.checked ? '1' : '0') }} /></label>
        <button className="item danger" onClick={() => { if (confirm('Hapus semua riwayat chat?')) { localStorage.removeItem('chats'); location.reload() } }}>Hapus semua riwayat</button>
      </section>
    </div>
  )
}
