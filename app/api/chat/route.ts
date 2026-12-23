export const maxDuration = 60

async function builtin(system: string, user: string) {
  const chatId = crypto.randomUUID(), deviceId = crypto.randomUUID()
  const messages = [['system', system], ['user', user]].map(([role, content]) => ({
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
    const { provider, key, model, system, user } = await req.json()
    if (!key || !model) return Response.json({ text: await builtin(system, `[Instruksi: ${system}]\n\n${user}`) })
    let url = '', headers: Record<string, string> = { 'content-type': 'application/json' }, body: object
    if (provider === 'anthropic') {
      url = 'https://api.anthropic.com/v1/messages'
      headers = { ...headers, 'x-api-key': key, 'anthropic-version': '2023-06-01' }
      body = { model, system, max_tokens: 4096, messages: [{ role: 'user', content: user }] }
    } else if (provider === 'gemini') {
      url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`
      headers['x-goog-api-key'] = key
      body = { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }] }
    } else {
      const base: Record<string, string> = { openai: 'https://api.openai.com/v1', groq: 'https://api.groq.com/openai/v1', openrouter: 'https://openrouter.ai/api/v1' }
      if (!base[provider]) throw new Error('Provider tidak dikenal.')
      url = `${base[provider]}/chat/completions`
      headers.Authorization = `Bearer ${key}`
      body = { model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }
    }
    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) })
    const j = await res.json()
    if (!res.ok) throw new Error(j.error?.message || `Provider error (${res.status})`)
    const text = j.choices?.[0]?.message?.content ?? j.content?.map((c: any) => c.text || '').join('') ?? j.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('')
    return Response.json({ text })
  } catch (e: any) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}
