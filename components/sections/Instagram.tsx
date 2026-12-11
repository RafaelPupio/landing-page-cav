'use client'
import { useEffect, useRef, useState } from 'react'
import Capitulo from '@/components/ui/Capitulo'
import type { Site } from '@/content/schema'
import type { PostInstagram } from '@/lib/instagram'

export default function Instagram({ conteudo, perfil }: { conteudo: Site['instagram']; perfil: string }) {
  const [posts, setPosts] = useState<PostInstagram[]>([])
  const [falhas, setFalhas] = useState<string[]>([])
  const lista = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const controller = new AbortController()
    let novaTentativa: ReturnType<typeof setTimeout> | undefined
    let tentativas = 0
    async function atualizar() {
      try {
        const resposta = await fetch('/api/instagram', { signal: controller.signal })
        if (!resposta.ok) return
        const dados = await resposta.json()
        if (!controller.signal.aborted && Array.isArray(dados.posts)) {
          if (dados.pendente && tentativas < 24) {
            tentativas++
            novaTentativa = setTimeout(atualizar, 5000)
            return
          }
          tentativas = 0
          setPosts(dados.posts)
          setFalhas([])
        }
      } catch { /* O acesso ao perfil continua disponível. */ }
    }
    // Carrega somente quando a seção se aproxima da tela.
    let intervalo: ReturnType<typeof setInterval> | undefined
    function iniciar() { void atualizar(); intervalo = setInterval(atualizar, 30 * 60 * 1000) }
    let observer: IntersectionObserver | undefined
    const secao = document.getElementById('instagram')
    if (typeof IntersectionObserver !== 'undefined' && secao) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(e => e.isIntersecting)) { observer?.disconnect(); iniciar() }
      }, { rootMargin: '300px' })
      observer.observe(secao)
    } else iniciar()
    return () => { controller.abort(); observer?.disconnect(); clearInterval(intervalo); clearTimeout(novaTentativa) }
  }, [])
  function mover(direcao: number) {
    lista.current?.scrollBy({ left: direcao * lista.current.clientWidth * 0.85, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  const visiveis = posts.filter(p => !falhas.includes(p.id))
  return (
    <Capitulo id="instagram" rotulo={conteudo.rotulo} titulo={conteudo.titulo}>
      {visiveis.length > 0 && <>
        <ul ref={lista} aria-label={conteudo.galeriaTexto} tabIndex={0} className="flex snap-x snap-mandatory gap-4 overflow-x-auto rounded-2xl pb-4 focus-visible:anel-de-foco">
          {visiveis.map(post => <li key={post.id} className="w-[80%] shrink-0 snap-start overflow-hidden rounded-2xl border border-creme/20 bg-creme/[0.03] sm:w-[46%]">
            <a href={post.url} target="_blank" rel="noopener noreferrer" className="block h-full rounded-2xl focus-visible:anel-de-foco">
              {/* URLs assinadas e temporárias da Meta; não passar pelo cache do otimizador. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={post.imagem} alt={post.legenda || conteudo.publicacaoTexto} width={480} height={600} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFalhas(atual => [...atual, post.id])} className="aspect-[4/5] w-full object-cover" />
              <div className="p-4">
                <p className="line-clamp-3 whitespace-pre-line text-sm text-creme/90">{post.legenda || conteudo.publicacaoTexto}</p>
                <time dateTime={post.data} className="mt-3 block text-xs text-creme/70">{new Date(post.data).toLocaleDateString('pt-BR', { timeZone: 'America/Cuiaba' })}</time>
              </div>
            </a>
          </li>)}
        </ul>
        <div className="mt-3 flex gap-3">
          <button type="button" aria-label={conteudo.anteriorTexto} onClick={() => mover(-1)} className="h-11 w-11 rounded-full border border-creme/25 text-creme focus-visible:anel-de-foco">←</button>
          <button type="button" aria-label={conteudo.proximoTexto} onClick={() => mover(1)} className="h-11 w-11 rounded-full border border-creme/25 text-creme focus-visible:anel-de-foco">→</button>
        </div>
      </>}
      <a href={perfil} target="_blank" rel="noopener noreferrer" className="mt-5 inline-block rounded-full border border-creme/25 px-6 py-3 font-semibold text-creme transition hover:border-creme focus-visible:anel-de-foco">{conteudo.perfilTexto}</a>
    </Capitulo>
  )
}
