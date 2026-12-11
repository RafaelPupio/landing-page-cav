import { afterEach, describe, expect, it, vi } from 'vitest'
import { normalizarPosts, obterFeed, sincronizar } from '@/lib/instagram'
const post = { id: '1', media_type: 'IMAGE', media_url: 'https://scontent.cdninstagram.com/a.jpg', permalink: 'https://www.instagram.com/p/abc/', timestamp: '2026-12-10T12:00:00Z', caption: 'Culto' }
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })
describe('Instagram', () => {
  it('preserva legenda e usa capa de Reel, nunca vídeo', () => {
    const posts = normalizarPosts([post, { ...post, id: '2', media_type: 'VIDEO', media_url: 'https://scontent.cdninstagram.com/v.mp4', thumbnail_url: post.media_url }])
    expect(posts).toHaveLength(2)
    expect(posts[1].imagem).toBe(post.media_url)
    expect(posts[0].legenda).toBe('Culto')
  })
  it('rejeita links, imagens e datas não confiáveis e vídeos sem capa', () => {
    expect(normalizarPosts([{ ...post, permalink: 'javascript:alert(1)' }, { ...post, media_url: 'https://cdninstagram.com.evil.com/a' }, { ...post, timestamp: 'invalid' }, { ...post, media_type: 'VIDEO' }])).toEqual([])
  })
  it('ordena do mais recente, remove duplicados e limita a 12', () => {
    const posts = normalizarPosts([...Array.from({ length: 20 }, (_, i) => ({ ...post, id: String(i), timestamp: `2026-12-${String(i + 1).padStart(2, '0')}T12:00:00Z` })), post])
    expect(posts).toHaveLength(12)
    expect(posts[0].id).toBe('19')
  })
  it('sem configuração não acessa rede nem expõe erros', async () => {
    vi.stubEnv('INSTAGRAM_ENABLED', '')
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch)
    expect(await obterFeed()).toEqual({ posts: [] })
    expect(fetch).not.toHaveBeenCalled()
  })
  it('falha de armazenamento não vaza credenciais', async () => {
    vi.stubEnv('INSTAGRAM_ENABLED', 'true')
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://example.upstash.io')
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'segredo')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('segredo')))
    expect(await obterFeed()).toEqual({ posts: [] })
    await expect(sincronizar()).rejects.toThrow()
  })
})
