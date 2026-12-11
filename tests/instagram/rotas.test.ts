import { afterEach, expect, it, vi } from 'vitest'
import { GET } from '@/app/api/cron/instagram/route'
import { GET as feed } from '@/app/api/instagram/route'
vi.mock('@/lib/instagram', () => ({ sincronizar: vi.fn(), obterFeed: vi.fn().mockResolvedValue({ posts: [] }) }))
import { sincronizar } from '@/lib/instagram'
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks() })
it('cron nega segredo ausente, incorreto e aceita segredo válido', async () => {
  vi.stubEnv('CRON_SECRET', '')
  expect((await GET(new Request('https://local/'))).status).toBe(401)
  vi.stubEnv('CRON_SECRET', 'segredo')
  expect((await GET(new Request('https://local/', { headers: { authorization: 'Bearer erradoo' } }))).status).toBe(401)
  expect(sincronizar).not.toHaveBeenCalled()
  expect((await GET(new Request('https://local/', { headers: { authorization: 'Bearer segredo' } }))).status).toBe(200)
})
it('feed público só devolve posts', async () => {
  expect(await (await feed()).json()).toEqual({ posts: [] })
})
it('não permite cachear resposta de sincronização pendente', async () => {
  const { obterFeed } = await import('@/lib/instagram')
  vi.mocked(obterFeed).mockResolvedValueOnce({ posts: [], pendente: true })
  const resposta = await feed()
  expect(resposta.headers.get('cache-control')).toBe('no-store')
  expect(await resposta.json()).toEqual({ posts: [], pendente: true })
})
