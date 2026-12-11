import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { obterFeed, sincronizar } from '@/lib/instagram'
const chave = 'cav:instagram:v1:'
const db = new Map<string, string>()
let usuario = 'comunidadearvoredavida'
let falharMedia = false
let renovacoes = 0
const original = { id: '1', media_type: 'IMAGE', media_url: 'https://scontent.cdninstagram.com/a.jpg', permalink: 'https://www.instagram.com/p/a/', timestamp: '2026-12-11T00:00:00Z' }
beforeEach(() => {
  db.clear(); usuario = 'comunidadearvoredavida'; falharMedia = false; renovacoes = 0
  vi.stubEnv('INSTAGRAM_ENABLED', 'true'); vi.stubEnv('INSTAGRAM_ACCESS_TOKEN', 'inicial')
  vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://teste.upstash.io'); vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'privado')
  vi.stubGlobal('fetch', vi.fn(async (input: string | URL, init: RequestInit) => {
    const u = new URL(input)
    if (u.hostname === 'teste.upstash.io') {
      const [cmd, key, value, ...args] = JSON.parse(init.body as string)
      let result: unknown = null
      if (cmd === 'GET') result = db.get(key) ?? null
      if (cmd === 'SET') {
        if (!args.includes('NX') || !db.has(key)) { db.set(key, value); result = 'OK' }
      }
      if (cmd === 'EVAL') { db.delete(chave + 'lock'); result = 1 }
      return Response.json({ result })
    }
    if (u.pathname.endsWith('/me')) return Response.json({ user_id: '123', username: usuario })
    if (u.pathname.endsWith('/refresh_access_token')) { renovacoes++; return Response.json({ access_token: 'renovado', expires_in: 5184000 }) }
    if (falharMedia) return new Response(null, { status: 503 })
    return Response.json({ data: [original], paging: { next: 'segredo' } })
  }))
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })
it('confere conta, persiste credencial e publica somente campos permitidos', async () => {
  const feed = await obterFeed()
  expect(feed.posts).toHaveLength(1)
  expect(JSON.stringify(feed)).not.toMatch(/inicial|privado|paging|access_token/)
  expect(db.has(chave + 'credencial')).toBe(true)
  expect(renovacoes).toBe(0)
})
it('nega conta diferente sem salvar token ou posts', async () => {
  usuario = 'outra'
  await expect(sincronizar()).rejects.toThrow('conta diferente')
  expect(db.has(chave + 'credencial')).toBe(false)
  expect(db.has(chave + 'feed')).toBe(false)
})
it('persiste token renovado mesmo se consulta de mídia falhar', async () => {
  db.set(chave + 'credencial', JSON.stringify({ token: 'velho', renovarDepois: 0 }))
  falharMedia = true
  await expect(sincronizar()).rejects.toThrow()
  expect(JSON.parse(db.get(chave + 'credencial')!).token).toBe('renovado')
  expect(renovacoes).toBe(1)
  expect(db.has(chave + 'lock')).toBe(false)
})
it('usa cache fresco sem consultar Meta', async () => {
  await obterFeed()
  vi.mocked(fetch).mockClear()
  expect((await obterFeed()).posts).toHaveLength(1)
  expect(vi.mocked(fetch).mock.calls.every(([u]) => String(u).startsWith('https://teste.upstash.io'))).toBe(true)
})
it('mantém cache recente na falha e descarta após 24h', async () => {
  await obterFeed(); falharMedia = true
  const cache = JSON.parse(db.get(chave + 'feed')!)
  db.set(chave + 'feed', JSON.stringify({ ...cache, atualizado: Date.now() - 3600000 }))
  db.delete(chave + 'tentativa')
  expect((await obterFeed()).posts).toHaveLength(1)
  db.set(chave + 'feed', JSON.stringify({ ...cache, atualizado: Date.now() - 86400001 }))
  expect((await obterFeed()).posts).toEqual([])
})
it('trava ocupada não consulta Meta nem substitui a credencial', async () => {
  db.set(chave + 'lock', 'outro')
  await sincronizar()
  expect(db.has(chave + 'credencial')).toBe(false)
  expect(db.get(chave + 'lock')).toBe('outro')
})
it('avisa que está pendente quando outra instância prepara o primeiro feed', async () => {
  db.set(chave + 'lock', 'outro')
  db.set(chave + 'tentativa', '1')
  expect(await obterFeed()).toEqual({ posts: [], pendente: true })
})
it('mantém retry mesmo se a trava desaparecer entre a leitura do feed e da trava', async () => {
  db.set(chave + 'tentativa', '1')
  expect(await obterFeed()).toEqual({ posts: [], pendente: true })
})
