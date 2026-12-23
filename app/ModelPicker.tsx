'use client'
import { useEffect, useState } from 'react'

type Model = { id: string; tag: string }

export default function ModelPicker({ model, setModel, onClose, onSettings }: { model: string; setModel: (m: string) => void; onClose: () => void; onSettings: () => void }) {
  const [models, setModels] = useState<Model[]>([])
  const [find, setFind] = useState('')
  const [info, setInfo] = useState('Memuat model…')

  useEffect(() => {
    const key = localStorage.getItem('key')
    if (!key) { setInfo('Belum ada API key. Tambahin dulu di pengaturan.'); return }
    fetch('/api/models', { method: 'POST', body: JSON.stringify({ provider: localStorage.getItem('provider'), key, base: localStorage.getItem('base') }) })
      .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setModels(j.models); setInfo('') })
      .catch(e => setInfo(e.message))
  }, [])

  const pick = (id: string) => {
    if (id) localStorage.setItem('model', id)
    else localStorage.removeItem('model')
    setModel(id); onClose()
  }

  return (
    <div className="shade" onClick={onClose}>
      <div className="bottom" onClick={e => e.stopPropagation()}>
        <header><button aria-label="Tutup" onClick={onClose}>✕</button><strong>Pilih model</strong></header>
        {models.length > 8 && <input className="wide" value={find} onChange={e => setFind(e.target.value)} placeholder="Cari model" />}
        <button className="item wide" onClick={() => pick('')}>{model ? '' : '✓ '}AI bawaan</button>
        {models.filter(m => m.id.toLowerCase().includes(find.toLowerCase())).map(m => (
          <button className="item wide" key={m.id} onClick={() => pick(m.id)}>{m.id === model ? '✓ ' : ''}{m.id}<span>{m.tag}</span></button>
        ))}
        <p>{info}</p>
        <button className="wide" onClick={onSettings}>Atur API key</button>
      </div>
    </div>
  )
}
