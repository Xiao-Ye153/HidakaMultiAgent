import { baseUrl } from '../../../lib/providers'

export const maxDuration = 60

async function builtin(system: string, user: string) {
  const chatId = crypto.randomUUID(), deviceId = crypto.randomUUID()
  const messages = [['user', user]].map(([role, content]) => ({
    id: crypto.randomUUID(), role, content, parts: [{ type: 'text', text: content }], createdAt: new Date().toISOString(),
  }))
  const res = await fetch('https://app.unlimitedai.chat/api/chat', {
    method: 'POST',
    headers: {
      'content-type': 'application/json', origin: 'https://app.unlimitedai.chat', referer: 'https://app.unlimitedai.chat/id',
      'user-agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36',
      'x-next-intl-locale': 'id', cookie: `NEXT_LOCALE=id; u_device_id=${deviceId}; home_chat_id=${chatId}`,
    },
    body: JSON.stringify({ chatId, messages, selectedChatModel: 'chat-model-reasoning', selectedCharacter: null, selectedStory: null, deviceId, locale: 'id' }),
    signal: AbortSignal.timeout(55000),
  })
  if (!res.ok) throw new Error(`AI bawaan gagal (${res.status}). Coba pakai API key.`)
  const out = (await res.text()).split('\n').map(l => { try { const j = JSON.parse(l); return j.type === 'delta' ? j.delta : '' } catch { return '' } }).join('')
  if (out.includes('pengguna anonim')) throw new Error('Batas AI bawaan tercapai. Persingkat pesan atau pakai API key.')
  return out
}

export async function POST(req: Request) {
  try {
    const { provider, key, model, system, user, base, search } = await req.json()
    if (!key || !model) return new Response(await builtin(system, `[Instruksi: ${system}]\n\n${user}`))
    let url = '', headers: Record<string, string> = { 'content-type': 'application/json' }, body: object
    if (provider === 'anthropic') {
      url = 'https://api.anthropic.com/v1/messages'
      headers = { ...headers, 'x-api-key': key, 'anthropic-version': '2023-06-01' }
      body = { model, system, max_tokens: 4096, messages: [{ role: 'user', content: user }] }
    } else if (provider === 'gemini') {
      url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`
      headers['x-goog-api-key'] = key
      body = { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], ...(search && { tools: [{ google_search: {} }] }) }
    } else {
      const root = baseUrl(provider, base)
      if (!root) throw new Error('Provider tidak dikenal.')
      url = `${root}/chat/completions`
      headers.Authorization = `Bearer ${key}`
      body = { model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], ...(provider === 'groq' && { max_tokens: 950 }) }
    }
    if (provider !== 'gemini') body = { ...body, stream: true }
    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), redirect: 'error', signal: req.signal })
    if (!res.ok || !res.body) {
      const j = await res.json().catch(() => ({}))
      throw new Error(j.error?.message || `Provider error (${res.status})`)
    }
    let rest = ''
    const dec = new TextDecoder(), enc = new TextEncoder()
    return new Response(res.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, out) {
        const lines = (rest + dec.decode(chunk, { stream: true })).split('\n')
        rest = lines.pop()!
        for (const line of lines) {
          if (!line.startsWith('data:')) continue
          try {
            const j = JSON.parse(line.slice(5))
            const t = j.choices?.[0]?.delta?.content || j.delta?.text || j.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('')
            if (t) out.enqueue(enc.encode(t))
          } catch {}
        }
      },
    })))
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}
