# Pina · milenapina.com.br

Site da Pina (artes da Milena Pina) com loja, portal do cliente e painel admin.

- **Front:** Vite + React + TypeScript (`src/`), hospedado no Lovable (publicação do projeto sincronizado com o GitHub). Também roda em qualquer Apache (`public/.htaccess`).
- **Banco, login e arquivos:** Supabase (`supabase/migrations/`).
- **Pagamento:** Mercado Pago Checkout Pro (`supabase/functions/mp-checkout`, `mp-webhook`).
- **Compra sem conta:** no checkout, quem não entrou informa nome, CPF, e-mail e entrega; `comprar-sem-conta` cria a conta e o pedido juntos e envia o link para criar a senha. E-mail ou CPF já cadastrado precisa entrar. Cupom só para quem entrou na conta.
- **E-mails:** Resend (compra aprovada, conta criada na compra, arte enviada, lançamentos).

## Rodar local

```
npm install
npm run dev            # usa o Supabase de produção (valores públicos em src/lib/supabase.ts)
VITE_PREVIA=true npm run dev   # só as 4 artes de prévia, sem banco
```

## Supabase

Projeto: **Pina Milena Pina** (`pihmvelkbnwlayqdkkwu`, organização LPX-SAAS, sa-east-1). Migrações e funções já aplicadas em 18/12/2026.

A URL e a chave publishable já são o padrão em `src/lib/supabase.ts`; `VITE_PINA_SUPABASE_URL` e `VITE_PINA_SUPABASE_KEY` só são necessárias para apontar para outro projeto.

## Publicar no Lovable (sem gastar créditos)

1. No projeto do Lovable, conectar o GitHub (cria um repositório novo).
2. Enviar este código para esse repositório por `git push` (o Lovable sincroniza sozinho, sem créditos).
3. Publish no Lovable, depois Domains → `milenapina.com.br` (domínio principal, sem subdomínio).
4. Na GoDaddy (DNS de milenapina.com.br): registros que o Lovable mostrar para o domínio raiz (A `@` → `185.158.133.1` e TXT `_lovable`).

1. Aplicar as migrações de `supabase/migrations/` (em ordem).
2. Publicar as funções: `frete`, `mp-checkout`, `mp-webhook` (sem JWT, ver `supabase/config.toml`), `download-art`, `order-shipped`, `send-launch`, `lembrete-pagamento` (sem JWT; publicar antes de aplicar a migração `lembrete_agendado`).
3. Segredos das funções (Dashboard → Edge Functions → Secrets):
   - `MP_ACCESS_TOKEN`: Access Token de produção do Mercado Pago.
   - `MP_WEBHOOK_SECRET` (opcional, recomendado): assinatura secreta do webhook no painel do Mercado Pago.
   - `RESEND_API_KEY`: chave do Resend com o domínio milenapina.com.br verificado.
   - `MELHOR_ENVIO_TOKEN`: token do Melhor Envio (permissão shipping-calculate) para o frete por CEP. Sem ele, cobra o frete reserva (mínimo R$ 20).
   - `SITE_URL`: `https://milenapina.com.br`.
   - `EMAIL_FROM` (opcional): remetente, padrão `Milena Pina <contato@milenapina.com.br>`.
4. Auth → URL Configuration: Site URL `https://milenapina.com.br` e redirects `https://milenapina.com.br/**`.
5. Tornar admin: `insert into public.user_roles (user_id, role) select id, 'admin' from auth.users where email = '<email>';`

## Variações e cupons

- Cada arte (`products`) tem variações em `product_variants` (nome, física ou digital, preço, ativa, peso e medidas) e uma principal. No enum, `tela` quer dizer física. O admin salva por `salvar_produto`. As colunas `products.price_*_cents` ficam sincronizadas por gatilho só por compatibilidade.
- Variação digital pode ter arquivo próprio (`variant_files`); sem ele, o cliente recebe o original da arte (`product_files`).
- Box: produto com artes em `box_items`. Preço, frete e cupom vêm das variações dele, como em qualquer arte; na digital, `arquivosDigitais` (`_shared/util.ts`) entrega o original de cada arte. A série é o texto de `products.serie`. Tudo editável em Admin > Artes.
- Cupons em `coupons` e `coupon_products`, salvos por `salvar_cupom`. O checkout mostra a prévia com `conferir_cupom`, mas quem calcula é `create_order`.
- Regras: percentual ou valor fixo por pedido, validade e limite de uso opcionais, um cupom por pedido, sem desconto no frete, artes nunca por menos de R$ 1,00. Pedido não pago segura o uso por 3 dias (`public.usos` e `CUPOM_DIAS` em `mp-checkout`).

## Avisos de venda, lembrete e origem

- **Venda nova:** pagamento aprovado gera e-mail para todos os admins (`mp-webhook`) e um contador no menu Admin, até alguém marcar como vista (`orders.visto_admin_em`).
- **Lembrete de pagamento:** `lembrete-pagamento` roda de hora em hora (pg_cron, 9h às 20h de Brasília) e manda um único e-mail por pedido, de 3 a 48 horas sem pagamento (`reservar_lembretes`).
- **Origem:** `src/lib/origem.ts` guarda por 30 dias de onde a pessoa veio (`utm_*` ou site anterior) e anota no pedido (`registrar_origem`). Relatório e gerador de links em Admin > Origem das vendas. `/inquietacoes` é o endereço curto para os vídeos: abre o box e conta como YouTube.
- **Imagem nos links:** o build (`vite.config.ts`) lê as artes ativas e grava um HTML por arte com título e imagem. Arte nova ou alterada só muda a prévia do link depois do próximo Publish.

## Proteção das artes

O site só mostra cópias de 800px com marca d'água (o admin gera automaticamente ao enviar uma arte). Os originais ficam no bucket privado `artes-originais` e só saem por link assinado depois do pagamento aprovado.

## Logo

O nome da marca aparece sempre com o logo oficial, nunca escrito em letra comum.

- No site: componente `src/components/Logo.tsx` (a cor acompanha o texto em volta).
- Nos e-mails da loja: já vem em `layoutEmail` (`supabase/functions/_shared/util.ts`). E-mail novo deve usar essa função.
- Nos e-mails de login: modelos em `docs/emails-login.md`, colados à mão no painel do Supabase.
- Arquivos: `public/logo/` (`pina-claro.svg`, `pina-escuro.svg`, `pina-email.png`). Não renomear o `pina-email.png`: os e-mails já enviados apontam para ele.
