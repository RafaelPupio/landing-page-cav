import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import Instagram from '@/components/sections/Instagram'
import { site } from '@/content/load'
afterEach(() => vi.unstubAllGlobals())
it('sem posts mantém acesso ao perfil e não inventa publicações', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ posts: [] }) }))
  render(<Instagram conteudo={site.instagram} perfil={site.redes.instagram} />)
  await waitFor(() => expect(fetch).toHaveBeenCalled())
  expect(screen.getByRole('link', { name: site.instagram.perfilTexto })).toHaveAttribute('href', site.redes.instagram)
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
})
it('mostra legenda, link seguro, imagem lazy e remove imagem quebrada', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ posts: [{ id: '1', imagem: 'https://scontent.cdninstagram.com/a.jpg', url: 'https://www.instagram.com/p/abc/', legenda: 'Encontro', data: '2026-12-11T00:00:00Z' }] }) }))
  render(<Instagram conteudo={site.instagram} perfil={site.redes.instagram} />)
  const img = await screen.findByRole('img')
  expect(img).toHaveAttribute('loading', 'lazy')
  expect(screen.getByRole('link', { name: /Encontro/ })).toHaveAttribute('rel', 'noopener noreferrer')
  expect(screen.getByRole('button', { name: site.instagram.proximoTexto })).toBeInTheDocument()
  fireEvent.error(img)
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
})
