import Cabecalho from '@/components/ui/Cabecalho'
import CtaFixo from '@/components/ui/CtaFixo'
import Hero from '@/components/sections/Hero'
import AcoesRapidas from '@/components/sections/AcoesRapidas'
import Trilha from '@/components/ui/Trilha'
import Historia from '@/components/sections/Historia'
import Proposito from '@/components/sections/Proposito'
import Cuidado from '@/components/sections/Cuidado'
import Lideranca from '@/components/sections/Lideranca'
import Credo from '@/components/sections/Credo'
import Mensagens from '@/components/sections/Mensagens'
import Instagram from '@/components/sections/Instagram'
import Agenda from '@/components/sections/Agenda'
import Generosidade from '@/components/sections/Generosidade'
import PrimeiraVez from '@/components/sections/PrimeiraVez'
import Citacao from '@/components/sections/Citacao'
import Visita from '@/components/sections/Visita'
import Rodape from '@/components/sections/Rodape'
import { site } from '@/content/load'

export default function Pagina() {
  return (
    <>
      {/* Fora do <main>: cabeçalho é landmark banner, e um <header> descendente de
          <main> perde esse papel na navegação por landmarks. */}
      <Cabecalho
        cabecalho={site.cabecalho}
        faixa={site.faixaServico}
        nome={site.site.nome}
        emblema={site.hero.emblema}
      />
      <main>
        <Hero hero={site.hero} />
        <AcoesRapidas acoes={site.acoesRapidas} />
        <Trilha>
          <Historia historia={site.historia} />
          <Proposito proposito={site.proposito} />
          <Mensagens mensagens={site.mensagens} />
          <Instagram conteudo={site.instagram} perfil={site.redes.instagram} />
          <Agenda agenda={site.agenda} />
          <Cuidado cuidado={site.cuidado} />
          <Lideranca lideranca={site.lideranca} />
          <Credo credo={site.credo} />
          <Generosidade generosidade={site.generosidade} />
          <PrimeiraVez primeiraVez={site.primeiraVez} />
          <Visita visita={site.visita} contato={site.contato} horarios={site.horarios} />
        </Trilha>
        <Citacao citacao={site.citacao} />
      </main>
      {/* Fora do <main> de propósito: um <footer> descendente de <main> perde o
          papel contentinfo e some da navegação por landmarks. */}
      <Rodape nome={site.site.nome} texto={site.rodape.texto} redes={site.redes} />
      <CtaFixo cta={site.ctaFixo} mapsUrl={site.contato.mapsUrl} />
    </>
  )
}
