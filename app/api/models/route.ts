import { baseUrl } from '../../../lib/providers'

export async function POST(req: Request) {
  try {
    const { provider, key, base } = await req.json()
    if (!key) throw new Error('Isi API key dulu.')
    let url: string, headers: Record<string, string> = { Authorization: `Bearer ${key}` }
    if (provider === 'anthropic') {
      url = 'https://api.anthropic.com/v1/models?limit=100'
      headers = { 'x-api-key': key, 'anthropic-version': '2023-06-01' }
    } else if (provider === 'gemini') {
      url = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200'
      headers = { 'x-goog-api-key': key }
    } else {
      const root = baseUrl(provider, base)
      if (!root) throw new Error('Provider tidak dikenal.')
      url = `${root}/models`
    }
    if (provider === 'openrouter') {
      const check = await fetch('https://openrouter.ai/api/v1/key', { headers, cache: 'no-store' })
      if (!check.ok) throw new Error('Key OpenRouter ditolak.')
    }
    const res = await fetch(url, { headers, cache: 'no-store', redirect: 'error' })
    if (!res.ok) throw new Error(`Key ditolak atau provider error (${res.status}).`)
    const json = await res.json()
    const list = Array.isArray(json) ? json : json.data || json.models || []
    const models = list.map((m: any) => ({
      id: m.id || m.name.replace('models/', ''),
      tag: provider !== 'openrouter' ? 'Cek harga' : Number(m.pricing?.prompt) === 0 && Number(m.pricing?.completion) === 0 ? 'Free' : 'Pay',
    }))
    return Response.json({ models })
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 400 })
  }
}
