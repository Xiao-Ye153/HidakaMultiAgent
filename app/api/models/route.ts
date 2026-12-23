export async function POST(req: Request) {
  const { provider, key } = await req.json()
  const bearer: Record<string, string> = { Authorization: `Bearer ${key}` }
  const map: Record<string, [string, Record<string, string>]> = {
    openai: ['https://api.openai.com/v1/models', bearer],
    groq: ['https://api.groq.com/openai/v1/models', bearer],
    openrouter: ['https://openrouter.ai/api/v1/models', bearer],
    anthropic: ['https://api.anthropic.com/v1/models?limit=100', { 'x-api-key': key, 'anthropic-version': '2023-06-01' }],
    gemini: ['https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { 'x-goog-api-key': key }],
  }
  if (!map[provider] || !key) return Response.json({ error: 'Pilih provider dan isi key.' }, { status: 400 })
  if (provider === 'openrouter') {
    const check = await fetch('https://openrouter.ai/api/v1/key', { headers: bearer, cache: 'no-store' })
    if (!check.ok) return Response.json({ error: 'Key OpenRouter ditolak.' }, { status: 401 })
  }
  const [url, headers] = map[provider]
  const res = await fetch(url, { headers, cache: 'no-store' })
  if (!res.ok) return Response.json({ error: `Key ditolak atau provider error (${res.status}).` }, { status: res.status })
  const json = await res.json()
  const models = (json.data || json.models || []).map((m: any) => ({
    id: m.id || m.name.replace('models/', ''),
    tag: provider !== 'openrouter' ? 'Cek harga' : Number(m.pricing?.prompt) === 0 && Number(m.pricing?.completion) === 0 ? 'Free' : 'Pay',
  }))
  return Response.json({ models })
}
