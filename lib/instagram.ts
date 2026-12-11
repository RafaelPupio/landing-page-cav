// Apenas servidor: nunca importar valores deste módulo em componentes client.
import { randomUUID } from 'node:crypto'
import { z } from 'zod'

export type PostInstagram = { id: string; imagem: string; url: string; legenda: string; data: string }
type Cache = { posts: PostInstagram[]; atualizado: number }
type Credencial = { token: string; renovarDepois: number }
const PREFIXO = 'cav:instagram:v1:'
const MEIA_HORA = 30 * 60 * 1000
const DIA = 24 * 60 * 60 * 1000
const mediaSchema = z.object({
  id: z.string(), media_type: z.enum(['IMAGE', 'VIDEO', 'CAROUSEL_ALBUM']),
  media_url: z.string().optional(), thumbnail_url: z.string().optional(),
  permalink: z.string(), caption: z.string().optional(), timestamp: z.string(),
})
function urlPermitida(valor: string | undefined, imagem = false): boolean {
  try {
    const u = new URL(valor ?? '')
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return false
    return imagem
      ? ['cdninstagram.com', 'fbcdn.net'].some(h => u.hostname === h || u.hostname.endsWith(`.${h}`))
      : ['instagram.com', 'www.instagram.com'].includes(u.hostname) && /^\/(p|reel|tv)\//.test(u.pathname)
  } catch { return false }
}
export function normalizarPosts(dados: unknown[]): PostInstagram[] {
  const posts = new Map<string, PostInstagram>()
  for (const dado of dados) {
    const resultado = mediaSchema.safeParse(dado)
    if (!resultado.success) continue
    const p = resultado.data
    const imagem = p.media_type === 'VIDEO' ? p.thumbnail_url : p.media_url
    if (!urlPermitida(imagem, true) || !urlPermitida(p.permalink) || !Number.isFinite(Date.parse(p.timestamp))) continue
    posts.set(p.id, { id: p.id, imagem: imagem!, url: p.permalink, legenda: p.caption ?? '', data: p.timestamp })
  }
  return [...posts.values()].sort((a, b) => Date.parse(b.data) - Date.parse(a.data)).slice(0, 12)
}
function habilitado() { return process.env.INSTAGRAM_ENABLED === 'true' }
async function redis<T>(comando: (string | number)[]): Promise<T> {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url?.startsWith('https://') || !token) throw new Error('Instagram: armazenamento não configurado')
  const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(comando), cache: 'no-store', signal: AbortSignal.timeout(5000) })
  if (!r.ok) throw new Error('Instagram: armazenamento indisponível')
  const body = await r.json()
  if (body.error) throw new Error('Instagram: operação de armazenamento falhou')
  return body.result as T
}
async function ler<T>(chave: string): Promise<T | null> {
  const valor = await redis<string | null>(['GET', PREFIXO + chave])
  return valor ? JSON.parse(valor) as T : null
}
async function gravar(chave: string, valor: unknown, ttl?: number) {
  await redis(['SET', PREFIXO + chave, JSON.stringify(valor), ...(ttl ? ['EX', ttl] : [])])
}
async function meta(caminho: string, token: string, parametros: Record<string, string>) {
  const u = new URL(caminho, 'https://graph.instagram.com/')
  for (const [k, v] of Object.entries(parametros)) u.searchParams.set(k, v)
  // A renovação exige access_token na query segundo a Meta. Nunca registrar a URL.
  if (caminho === 'refresh_access_token') u.searchParams.set('access_token', token)
  const r = await fetch(u, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error('Instagram: consulta Meta falhou')
  return r.json()
}
/** Chamado sob demanda e pelo cron. A trava evita renovação concorrente entre instâncias. */
export async function sincronizar(): Promise<void> {
  if (!habilitado()) return
  const dono = randomUUID()
  if (await redis(['SET', PREFIXO + 'lock', dono, 'NX', 'EX', 90]) !== 'OK') return
  try {
    const agora = Date.now()
    let credencial = await ler<Credencial>('credencial')
    if (!credencial) {
      const token = process.env.INSTAGRAM_ACCESS_TOKEN
      if (!token) throw new Error('Instagram: autorização pendente')
      credencial = { token, renovarDepois: agora + DIA + 60_000 }
      // Persistir só depois de confirmar a conta correta abaixo.
    }
    const versao = process.env.INSTAGRAM_GRAPH_VERSION || 'v27.0'
    if (!/^v\d+\.0$/.test(versao)) throw new Error('Instagram: versão inválida')
    const resposta = await meta(`${versao}/me`, credencial.token, { fields: 'user_id,username' })
    const conta = z.object({ user_id: z.string().regex(/^\d+$/), username: z.string() }).parse(resposta.data?.[0] ?? resposta)
    const esperada = process.env.INSTAGRAM_USERNAME || 'comunidadearvoredavida'
    if (conta.username.toLowerCase() !== esperada.toLowerCase()) throw new Error('Instagram: conta diferente da configurada')
    if (agora >= credencial.renovarDepois) {
      const renovacao = await meta('refresh_access_token', credencial.token, { grant_type: 'ig_refresh_token' })
      const validada = z.object({ access_token: z.string().min(1), expires_in: z.number().positive() }).parse(renovacao)
      credencial = { token: validada.access_token, renovarDepois: agora + Math.min(7 * DIA, validada.expires_in * 500) }
    }
    // Salvar renovação antes de consultar mídias: uma falha posterior não perde o token.
    await gravar('credencial', credencial)
    const bruto = await meta(`${versao}/${conta.user_id}/media`, credencial.token, { fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp', limit: '50' })
    const respostaMedia = z.object({ data: z.array(z.unknown()) }).parse(bruto)
    const cache: Cache = { posts: normalizarPosts(respostaMedia.data), atualizado: agora }
    await gravar('feed', cache, 86400)
  } finally {
    // Só o dono libera a trava (inclusive se a chamada ultrapassou seu TTL).
    await redis(['EVAL', "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end", 1, PREFIXO + 'lock', dono]).catch(() => {})
  }
}
export async function obterFeed(): Promise<{ posts: PostInstagram[]; pendente?: boolean }> {
  if (!habilitado()) return { posts: [] }
  let cache: Cache | null = null
  try {
    cache = await ler<Cache>('feed')
    if (!cache || Date.now() - cache.atualizado >= MEIA_HORA) {
      // Marcador curto contém tentativas durante indisponibilidade da Meta.
      if (await redis(['SET', PREFIXO + 'tentativa', '1', 'NX', 'EX', 300]) === 'OK') {
        await sincronizar()
      }
      cache = await ler<Cache>('feed')
      if ((!cache || Date.now() - cache.atualizado >= DIA) && await redis(['GET', PREFIXO + 'tentativa'])) {
        return { posts: [], pendente: true }
      }
    }
  } catch { /* Não expor erro da Meta, tokens ou infraestrutura ao visitante. */ }
  return { posts: cache && Date.now() - cache.atualizado < DIA ? cache.posts : [] }
}
