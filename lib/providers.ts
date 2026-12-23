export const BASE: Record<string, string> = {
  openai: 'https://api.openai.com/v1', openrouter: 'https://openrouter.ai/api/v1', groq: 'https://api.groq.com/openai/v1', grok: 'https://api.x.ai/v1',
  mistral: 'https://api.mistral.ai/v1', together: 'https://api.together.xyz/v1', deepseek: 'https://api.deepseek.com/v1', cerebras: 'https://api.cerebras.ai/v1',
  fireworks: 'https://api.fireworks.ai/inference/v1', kimi: 'https://api.moonshot.ai/v1', qwen: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
  minimax: 'https://api.minimax.io/v1', huggingface: 'https://router.huggingface.co/v1', nvidia: 'https://integrate.api.nvidia.com/v1',
  sambanova: 'https://api.sambanova.ai/v1', deepinfra: 'https://api.deepinfra.com/v1/openai', nebius: 'https://api.tokenfactory.nebius.com/v1',
  siliconflow: 'https://api.siliconflow.com/v1', cohere: 'https://api.cohere.ai/compatibility/v1', upstage: 'https://api.upstage.ai/v1',
}

export function baseUrl(provider: string, custom?: string) {
  if (provider !== 'custom') return BASE[provider]
  const u = new URL(custom || '')
  if (u.protocol !== 'https:' || !/[a-z]/i.test(u.hostname) || /(^localhost$|\.local$|\.internal$|^\[)/i.test(u.hostname)) throw new Error('URL custom harus https dan publik.')
  return u.href.replace(/\/$/, '')
}
