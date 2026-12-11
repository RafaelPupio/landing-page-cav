# Plano de integração Instagram

**Goal:** carrossel automático da conta da igreja.
**Spec:** ../specs/2026-12-11-instagram-design.md
**Architecture:** cliente leve → rota somente leitura → cache Redis privado → Meta.
**Tech Stack:** Next.js, fetch, Zod, Vitest; Redis REST sem SDK adicional.

1. Testar antes: normalização de fotos/Reels, URLs inválidas, conta divergente,
   falha Meta, renovação persistida, trava, endpoint sem segredo e cron autenticado.
2. Implementar serviço Meta e armazenamento privado; cache 30min, fallback limitado,
   renovação após 24h no primeiro uso e semanal em seguida; cron diário.
3. Testar e implementar carrossel acessível, inserir em Mensagens, conteúdo e CSP.
4. Escrever configuração guiada e variáveis; executar npm test, build e lint.
5. Atualizar brain, commit/push em branch e PR draft. Ativação aguarda app Meta,
   autorização da conta e Redis privado; não confundir testes simulados com conexão real.
