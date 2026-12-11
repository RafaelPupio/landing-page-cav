# Conectar o Instagram da comunidade

## Estado

Código preparado; conta profissional confirmada por Rafael. App Meta ainda não criado,
Redis e variáveis ainda não configurados. Testes usam respostas simuladas: não comprovam
conexão à conta real. Não habilitar em produção antes da validação abaixo.

## 1. Aplicativo Meta (Rafael)

Abra https://developers.facebook.com/apps/ e crie um aplicativo para a API Instagram.
Quando solicitado, selecione Business/Empresa. Na configuração Instagram, use Instagram
Login (não requer Página Facebook). Adicione `comunidadearvoredavida` como conta gerenciada,
aceite o convite se solicitado e autorize somente `instagram_business_basic`.

Para a própria conta adicionada ao painel, a documentação prevê Standard Access.
Advanced Access/App Review é necessário para contas de outros clientes; não é o nosso caso.
Cadastros/verificações exigidos pelo painel devem ser concluídos pelo titular.

Em Instagram → API setup with Instagram login → Generate token, faça o login oficial
no Instagram. O token gerado no painel é longo, com validade de 60 dias segundo a Meta.
Gere um token novo ao ativar; não reutilize um quase expirado. Não copie no chat,
em screenshots, GitHub ou arquivos versionados. Não precisamos da senha da conta nem
do App Secret para esse fluxo de uma única conta.

## 2. Armazenamento privado

Conecte um banco Upstash Redis REST ao projeto Vercel `landing-page-cav` via Marketplace,
ou use uma instância dedicada existente. Confira preço/limite antes de contratar. O código
não cria recursos pagos. Redis guarda o token renovado e o cache de posts; memória local e
variáveis de ambiente sozinhas não persistem renovações entre instâncias/deploys.

Não compartilhar o banco com previews habilitados. Somente produção terá INSTAGRAM_ENABLED=true.
Chaves usam prefixo `cav:instagram:v1:`. Credenciais Redis permitem ler o token; tratá-las como
segredo. TLS protege o tráfego e nenhuma resposta pública contém a credencial.

## 3. Variáveis privadas na Vercel

Settings → Environment Variables → Production (nenhuma com prefixo NEXT_PUBLIC_):

| Nome | Valor |
|---|---|
| INSTAGRAM_ENABLED | `true` após configurar tudo |
| INSTAGRAM_ACCESS_TOKEN | Token novo gerado no painel Meta |
| INSTAGRAM_USERNAME | `comunidadearvoredavida` |
| INSTAGRAM_GRAPH_VERSION | `v27.0` conforme documentação consultada; validar versão no painel |
| UPSTASH_REDIS_REST_URL | Endpoint HTTPS do banco |
| UPSTASH_REDIS_REST_TOKEN | Credencial REST privada com leitura/escrita |
| CRON_SECRET | Segredo aleatório forte (mínimo recomendado 32 bytes) |

Usar painel Vercel ou entrada interativa `vercel env add NOME --project landing-page-cav
--scope rafael-e2fe` (não passar valor na linha de comando). Faça redeploy após configurar.
Para testes locais, usar `.env.local`, ignorado pelo git, e banco separado.

## Atualização e limites

- `/api/instagram`: somente GET público, devolve até 12 itens sanitizados.
  Na primeira sincronização concorrente, sinaliza pendência sem cache HTTP; o cliente
  tenta novamente a cada 5s (até 24 vezes), sem aguardar o ciclo de 30min.
- Consulta Meta sob demanda com cache de 30 minutos, nova tentativa após falha no mínimo 5min.
- Cliente inicia a consulta ao aproximar a seção da tela e repete a cada 30min enquanto aberta.
- Cron diário `0 10 * * *` UTC, autenticado pela Vercel com CRON_SECRET. No plano Hobby,
  execução pode variar dentro da hora. Verificar status do cron no painel após publicar.
- Primeira renovação após pelo menos 24h; depois semanal. Token novo é salvo antes da busca
  de mídia. Trava Redis impede renovação concorrente. Revogação pode exigir reconexão manual.
- Último feed válido por até 24h em falha; depois permanece link ao perfil.
- URLs de mídia da Meta são temporárias. Imagem que falhar é removida do carrossel.
- Reels aparecem como capa com link para Instagram; sem autoplay, embeds ou scripts externos.
- Ao excluir um post no Instagram, ele some após uma atualização bem-sucedida; falhas podem
  manter a versão anterior por até 24h. Desabilitar INSTAGRAM_ENABLED em caso de retirada urgente.

## Reconectar

Desabilitar integração, gerar token novo, atualizar INSTAGRAM_ACCESS_TOKEN e apagar somente
`cav:instagram:v1:credencial`, `cav:instagram:v1:feed`, `cav:instagram:v1:tentativa` no banco.
Reabilitar e redeploy. Isso impede que uma credencial antiga persistida prevaleça sobre a nova.
Nunca apagar banco inteiro. Troca de conta exige atualizar também usuário, links e autorização.

## Verificação antes de merge/ativação

1. `npm test && npm run build && npm run lint`.
2. Em produção, `/editar` e `/api/content` continuam 404; cron sem segredo retorna 401.
3. Com configurações reais: `/api/instagram` devolve publicações da comunidade, sem tokens,
   campos de paginação ou erros internos. Conferir ao menos um post com o Instagram original.
4. Testar celular: arrastar cards, botões, teclado, abrir post, imagem quebrada e estado vazio.
5. Executar cron autenticado sem registrar segredo no comando/log; confirmar nova data do feed.
6. Após elegibilidade, confirmar renovação persistida e uso em outra instância/deploy.
   Só então declarar ciclo de renovação validado de ponta a ponta.

## Fontes consultadas em 2026-12-11

- https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login
- https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/get-started
- https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login
