# Instagram da comunidade

Rafael escolheu a integração direta com a Meta e confirmou acesso e Painel profissional.
Alternativas consideradas: widgets externos (menos controle e custo de fornecedor) e
incorporação manual (não atende atualização automática).

Carrossel nativo após Mensagens: até 12 publicações, fotos e capas de vídeos, sem autoplay,
rolagem horizontal e botões acessíveis; clique abre a publicação original. Textos de interface
em site.json. Sem posts/configuração, mantém apenas link do perfil. Home segue estática;
componente consulta endpoint público que só devolve campos sanitizados.

Instagram Login, permissão instagram_business_basic, token longo gerado no painel Meta
para a conta gerenciada. Não é necessário login público/OAuth de visitantes. Token inicial
em variável privada; Redis REST privado (Upstash) persiste renovações e cache entre deploys.
Cache de 30 minutos, atualizado sob demanda; cron diário renova autorização elegível e
verifica feed. Renovar não dispensa nova autorização quando Meta revogar acesso.

Timeouts, trava distribuída, validação de conta e URLs, nenhum segredo nas respostas/logs.
Posts anteriores por até 24h numa falha transitória; depois fallback ao perfil. CSP libera
somente imagens CDN da Meta; não liberar scripts de terceiros. Redis/Meta ausentes não
quebram o site. Produção só pode ser declarada conectada após leitura real da conta.
