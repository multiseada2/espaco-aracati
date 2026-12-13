# Melhorias — v5.1: animações suaves + regra nova de estoque + Hallmark + Peach Sorbet + micro-interações ABC (2026-12-13)

Trabalho local e NÃO publicado (o site ao vivo continua na v5.0). Cinco mudanças empilhadas sobre a v5.0 publicada, a pedido do usuário: (1) animações suaves; (2) regra nova de estoque (baixa na criação do pedido, não mais na entrega); (3) skill Hallmark (reel do @gabrielribeiroweb); (4) paleta Peach Sorbet (carrossel do @uiuxaadi, slide 10/10); (5) micro-interações do ABC of UI (reel do @anside_design). Nada muda na arquitetura: sincronização continua pelo GitHub sem senha, só produtos/estoque; pedidos ficam em cada aparelho; nada de Firebase, Supabase, senha ou criptografia.

## Regra nova de estoque (substitui a da v4.4)

- **Criar o pedido baixa o estoque na hora**, pela quantidade pedida, ainda pendente. A confirmação da vitrine diz "Seu pedido já separou as peças no estoque."
- **Cancelar devolve** (pendente ou entregue), se o pedido baixou.
- **Marcar entregue NÃO mexe** no estoque (já baixou na criação); a confirmação diz "O estoque já baixou quando o pedido foi feito, então entregar não muda o estoque" e a tela de conclusão mostra "Já baixado na criação do pedido".
- **Voltar para pendente NÃO mexe** (continua baixado); o aviso diz "O estoque continua baixado".
- **Criação sem estoque é bloqueada:** quantidade maior que o disponível mostra "Só restam X un. desta peça em estoque. Diminua a quantidade e tente de novo." e nenhum pedido é criado; peça esgotada continua sem pedir. A guarda relê o banco na criação (`saveOrderWithStock`), então cobre a corrida em que outra aba vendeu no meio do pedido.
- **PDV continua baixando na venda** como antes; **pedido por QR segue a regra nova**: a importação baixa o estoque neste aparelho (a vitrine baixou no aparelho do cliente, mas o admin tem sua própria cópia) e a tela de conclusão ganha a linha "Estoque" ("Reservado: baixou de X para Y un."; sem peça ou sem estoque, o pedido entra mesmo assim, sem a marca, com aviso).
- **Compatibilidade com pedidos antigos (sem inflar o estoque):** a trava `stockDeducted` foi reaproveitada ("o estoque deste pedido já foi baixado"). Pedido antigo pendente (sem a marca, nunca baixou): cancelar não devolve nada. Pedido antigo entregue (com a marca, baixou na entrega pela regra velha): cancelar devolve normalmente. Pedido novo: a marca é posta na criação. Entregar um antigo pendente sem marca baixa na entrega (só esse caso, uma vez, guardado pela marca). Textos de ajuda do admin e da PDP foram reescritos para a regra nova.
- **Entrega continua sem criar venda** (decisão pendente herdada): o valor não entra em "Vendas e Repasses do Dia".

## Animações suaves (200–400ms, um easing, só transform/opacity)

- **Reveal dos cards** ao rolar (IntersectionObserver, 350ms, `translateY(10px)` + opacidade; sem JS os cards já nascem visíveis; `prefers-reduced-motion` desliga tudo).
- **PDP** abre com fade + leve subida e um pop mínimo (`translateY(14px) scale(.98)`, 350ms); o clique funciona no meio da animação.
- **Hover no card:** zoom bem leve na foto (1.045) + surgimento suave do CTA.
- **Menu mobile** entra com `menuIn` (300ms) e o hambúrguer vira X; **hero** entra com `fadeUp` (450ms); **login** sai com fade (`loginOut`, 240ms).
- Durações suaves, sem bounce, sem cor, sem escala exagerada. Nada de `transition: all`, nada de animar width/height/top/left (piso Hallmark, regra 2).

## Hallmark (skill instalada v2.0.0, aplicada ao design existente — o usuário a nomeou)

- **Piso aplicado:** cores e fontes só via tokens no `:root`; nunca `transition: all`; nunca animar width/height/top/left; nunca itálico em título romano; `overflow-x: clip` em html e body; grid com `minmax(0,1fr)`; `:focus-visible` em todo interativo; toda animação com fallback de `prefers-reduced-motion` e conteúdo visível sem JS; nenhuma métrica/testemunho inventado; **nunca eyebrow e nunca rótulo em caixa alta com tracking**; nunca meta com ponto no meio, seta grudada no link ou ponto decorativo; nunca gradiente roxo-azul, card dentro de card, emoji como ícone.
- **Onde o Glein cedeu (decisão registrada):** a regra 9 do piso não é dispensável, então **todos os rótulos passaram de mono CAIXA ALTA com tracking largo para frase normal/minúsculas, sem tracking** (navegação, filtros, botões, tags, cabeçalhos de tabela). A mono continua como face de rótulo onde a skill permite; o resto do Glein fica (full-bleed, hairlines, raio zero, sem sombras, peso 400).
- **Eyebrows removidos:** "Collection" do hero da vitrine e o monograma "EA" do cartão de login; o título já diz o que é. O resumo passou a usar vírgulas ("12 peças, 172 em estoque, 6 artesãs, dados da loja").
- **Correções de sloplint:** 48 literais de cor/fonte tokenizados, 33 usos de #fff/#000 puros tokenizados, 2 `position: sticky` com `top: 0` resolvidos (sidebar e topbar viraram `fixed`, com `--topbar-h: 64px`), `overflow-x: hidden` virou `clip`, trilhas de grid `1fr` viraram `minmax(0,1fr)`, estado escondido do card sob `html.js`, 39 espaçamentos fora da escala de 4px ajustados (ex.: gap da grade 10px → 12px), `:active` em todos os interativos da vitrine, `text-wrap: balance` nos títulos, `tabular-nums` nos números de estoque, `box-shadow` no lugar de borda 2px para `aria-invalid`, título/og/twitter com vírgula em vez de travessão, `#pdp-photo` com `src` de reserva. **Sloplint final: 0 FAIL, 0 REFLEX, 0 WARN, 3 ANSWERED, 13 DISMISSED** (o tier de render não roda aqui — sem puppeteer-core; a suíte E2E cobre o render). Após o último ajuste de CSS (seletor do reveal), nova rodada confirmou 0 FAIL, 0 REFLEX, 0 WARN.
- **Dois defeitos reais achados pela suíte e corrigidos nesta versão:** (1) o reveal deixava a vitrine invisível — `html.js .card` (especificidade 0,2,1) ganhava de `.card.in` (0,2,0) e o card nunca aparecia; o seletor virou `html.js .card.in`. (2) o pulinho do selo de pendentes nunca era visto — quase todo caminho chama `renderNav()` duas vezes seguidas (direto + via `render()`), e o segundo redesenho apagava o `.bump` no mesmo instante; agora um "armado" de 2 s recoloca a classe a cada redesenho nesse intervalo (`badgeBumpArmed` em `app.js`).

## Paleta Peach Sorbet (substitui o "zero cor" do Glein — decisão mais recente do usuário)

- Tons exatos: `#7A2E1E` (marrom escuro), `#C24D33` (terracota), `#FF7A59` (pêssego forte), `#FFA98A` (pêssego claro), `#FFD6C2` (pêssego bem claro), `#FFF4EF` (quase branco rosado). Todos via tokens no `:root`.
- Papéis (60-30-10): fundo da página `#FFF4EF`; superfícies/áreas claras `#FFD6C2`; texto principal `#7A2E1E`; acento/CTA `#C24D33`/`#FF7A59`; `#FFA98A` para detalhes e estados intermediários; hairlines em tom escuro suave derivado da paleta. Status continua por palavras, nunca só por cor.
- **Ajuste de contraste (medido em Python e conferido no navegador, tudo ≥ 4.5:1):** o terracota exato `#C24D33` com texto branco dá 4.41:1, abaixo do AA 4.5:1 — por isso todo fundo com texto pequeno branco usa o terracota escurecido **`#A63E28`** (mesma família, 5.82:1) como `--accent-deep`; o `#C24D33` exato fica só para detalhes sem texto pequeno, anel de foco e a barra de progresso. O `#FF7A59` nunca carrega texto pequeno (2.38:1 com branco, 3.66:1 com escuro) — só decorativo (listras da faixa tecida). Texto `#7A2E1E` sobre `#FFF4EF` = 8.69:1; sobre `#FFD6C2` = 7.0:1; texto atenuado `#8C4A36` sobre `#FFF4EF` = 6.18:1. Tema escuro do admin refeito na mesma família (fundo `#7A2E1E`, superfícies `#8A3A24`/`#9A4630`, texto `#FFF4EF`, atenuado `#FFD6C2`, acento `#FFA98A` com texto escuro 5.05:1).
- **Manifesto/tema:** `theme-color` e `background_color` do manifesto `#f6efe4` → `#FFF4EF`; `index.html` e `landing.html` com `theme-color #FFF4EF` (a vitrine ganhou o `link` do manifesto, que não tinha).
- Cores de canvas (QR e rótulos desenhados) continuam `#000`/`#fff` em pixels — não são CSS e não mudam; o contraste de leitura do QR está preservado.

## Micro-interações ABC of UI (só as que existem no site; nada de função nova)

- **Aplicadas:** Send Button (spinner `.sending` durante o envio) + Ripple Tap (toque suave em `#want`/`.of-send`/`.of-next`/`.btn-primary`) no pedido por etapas; Progress Bar suave nas etapas (`scaleX` 1/3 → 2/3 → 1); Toast nas confirmações (animação `toastIn`); Modal Pop na abertura da PDP; Accordion nas seções de ajuda (`details.advanced`, marcador `›` gira 90°); Search Expand na busca (`flex-grow` 1 → 2, nunca width); Menu-Close animado no menu mobile; Skeleton (4 cartões estáticos, substituídos pelos cards) enquanto a vitrine carrega; Checkbox/Radio nos filtros e no checklist POP (marcado esmaece, ponto da etapa dá um pulinho); Stepper no seletor de quantidade (`.bump` a cada toque); Copy com confirmação no link/QR do pedido (`.copied` + "Copiado!"); Toggle no som de alerta de pedido (ícone encolhe e esmaece ao silenciar); Day/Night no botão de tema (ícone gira 180°); Tab Switch nas abas do PDV/Estoque; Notification no selo de pendentes (`.bump` quando a contagem cresce); Unlock no login (cartão sai com fade).
- **Descartadas por não existirem no site:** Like Burst, Star Rating, Play/Pause, Equalizer, Charging, Card Flip, Drag to Sort, Swipe Delete, Avatar Stack, Grid-List, Range Slider, Typing, Float Label, Connecting, Open Folder, Doc Preview, Progress Ring, Carousel, Bar Chart. Download e Trash existem como funções (baixar backup, excluir peça), mas não ganharam a micro-interação da lista: o backup confirma por toast e a exclusão é um modal de confirmação — não foi inventado progresso falso nem animação de lixeira.
- Todas em CSS/transições suaves, na Peach Sorbet, cumprindo o piso Hallmark.

## Corte das fotos (revisão pedida — sem mudança)

- As 12 fotos do catálogo são 1200×1200. Na grade 3:4 e na PDP 4:3 do celular, conferido por contact sheet (Playwright) e inspeção visual: **todas as peças aparecem inteiras**; só detalhes de borda encostam no corte (gancho do cabide do vestido, pontas da alça da bolsa de couro, topo do cabelo da boneca, aba do chapéu). Nenhum `object-position` ajuda sem prejudicar outro lado (a boneca ocupa ~2%–97% da altura; nenhuma janela de 75% a mostra inteira). **Os "cortes estranhos" do print do usuário eram da v4.6 em cache** (título serifado, que não existe na v5.0), como suspeitado. Nenhuma foto nova foi inventada e nenhum enquadramento mudou.

## Testes (`tests-v51/run-e2e-v51.js`, Playwright + Chromium headless, localhost, API do GitHub simulada)

- **17/17 passando, 0 falhando, zero erros de console e zero violações de CSP** (rodada final v51-run5; a adaptação partiu da suíte v5.0 e reescreveu os cenários de estoque para a regra nova). Cobertura: vitrine Peach medida no navegador (tokens, gap 12px, rótulo `#FFF4EF` sobre a foto, CTA no hover, cabeçalho que some ao rolar), grade, filtros, busca, PDP, pedido por etapas com QR, **regra nova de estoque em todos os fluxos** (criação baixa Vaso 22 → 20; reabrir não mexe; entregar de novo não baixa 2x; duplo clique não duplica; cancelar pendente devolve Bolsa 14 → 13 → 14; cancelar entregue devolve Toalha 10 → 8 → 10; criação bloqueada sem estoque; legado pré-v4.4 sem inflar; PDV sem duplicar; sync empurra Chapéu 24 na criação; QR importa e reserva Bolsa 14 → 13; offline baixa na criação), **animações** (reveal com estado final, PDP com clique no meio da animação, sem layout shift, `prefers-reduced-motion` desliga o movimento), **Hallmark + Peach + micro-interações** (rótulos sem caixa alta/tracking, tokens, skeleton, busca, barra, stepper, envio, cópia, acordeão, tema, som, selo, toast, login), celular 390/320 sem overflow, admin completo. Prints em `prints/v51-*.png` (vitrine 1280/390, PDP, PDP no meio da animação, pedido por etapas, admin 1280/390, 320, offline, pedidos, estoque antes/depois, confirmação de entrega, pedido cancelado).
- **Detector unslop-anything:** baseline v5.0 = 0 achados; v5.1 final = **0 achados**.
- **Versão:** rodapés `v5.0 → v5.1` (admin e vitrine); cache do service worker v27 → v28 (`sw.js`). `node --check` OK nos JS alterados (`app.js`, `landing.js`, suíte).
- **Pontos menores conhecidos (herdados):** cabeçalhos da tabela de Estoque quebram em duas linhas em 1280px; o QR da confirmação do pedido continua abaixo da dobra em 1280×800; a entrega de pedido continua sem criar venda.

# Melhorias — v5.0: front refeito no sistema Glein (Refero Styles) (2026-12-13)

Trabalho local e NÃO publicado (o site ao vivo continua na v4.6). O usuário mandou reformular de novo, desta vez com a referência https://styles.refero.design/style/2e4ce685-9f49-47a3-9577-bc4f196bd8f7 — o sistema **Glein** (original em https://glein.wien, estudado visualmente e medido por Playwright antes de implementar: tokens verificados por getComputedStyle no site original). Mudança ESTRUTURAL de novo, não só de cara: a grade ATELIER da v4.5 continua como base estrutural (4 colunas, filtros, cards 3:4, PDP, pedido por etapas), mas o sistema visual muda por inteiro. Nada muda na arquitetura: sincronização continua pelo GitHub sem senha, só produtos e estoque; pedidos ficam em cada aparelho; nada de Firebase, Supabase, senha ou criptografia. Skill primária: refero-design (research-first); detector unslop-anything no final; TDD com a suíte E2E adaptada antes de qualquer mudança de código.

## O que mudou de sistema visual

- **Paleta monocromática editorial:** Bone White `#ffffff`, Midnight Black `#000000`, Warm Sand `#ebe6dc`, cinza `#5c5c5c`. ZERO acento cromático — Gloock, dourado `#C9A961` e terracota `#B4551F` saem por inteiro. A fotografia vira a história de cor.
- **Tipografia peso 400 em tudo:** Inter 400 (grotesca) + IBM Plex Mono 400 (voz utilitária: navegação, rótulos, botões, tags, meta do rodapé), ambas locais em woff2 (a Plex Mono foi baixada do Google Fonts e guardada em `assets/fonts/plex-mono-400.woff2`, 14.648 bytes; nada de CDN). Hierarquia só por tamanho, escala Major Third (1.25) a partir de 16px, display até 111px. Sem bold, sem semibold, sem itálico serifado.
- **Componentes finíssimos:** bordas hairline pretas de 1px, raio zero em tudo, sem sombras, sem elevação. Seções separadas por faixas Warm Sand ou hairlines.
- **Faixa superior:** de preta para Warm Sand com texto preto ("Retire na loja: o valor vai todo para a artesã", frase verdadeira, mantida).
- **Cabeçalho:** branco, 84px (64px no celular), logo Inter 30px central, links em mono caixa alta.
- **Hero:** só de texto, branco, display Inter 400 até 111px ("Todas as peças"), subtítulo "Feitas à mão com intenção".
- **Grade full-bleed:** fotos encostam umas nas outras (gap 10px, como no Glein original; sem margem lateral no catálogo), sem moldura, sem sombra. **Rótulo de categoria branco centralizado sobre a foto** (30px no desktop, 20px no celular) — antes ficava abaixo da foto, em caixa alta. Nome e preço em Inter 20px abaixo da foto, artesã em cinza.
- **CTA no hover:** de barra branca para texto branco em mono com sublinhado, direto sobre a foto (o "mehr anzeigen" do Glein), sem barra de fundo.
- **Filtros:** pílulas quadradas em mono, ativa preta com texto branco; busca com borda preta 1px e raio zero.
- **Rodapé:** de preto para branco, com wordmark gigante "Espaço Aracati" em Inter 111px e 5 colunas ("Visite a loja" com o endereço real, Terminal Rodoviário / Aracati · Ceará, sem telefone nem horário inventados). Versão `v5.0 · funciona sem internet` agora também no rodapé da vitrine.
- **Admin realinhado ao mesmo sistema** (`index.html`, `assets/css/app.css`, por subagente, sem tocar em `app.js`): fundo branco, sidebar Warm Sand, mono em rótulos e botões, hairlines pretas, raio zero, pílula flutuante preta com ativo branco, tema escuro monocromático (fundo `#000000`, texto branco). **Status por palavras, nunca por cor:** os selos `.badge-green/.badge-orange/.badge-red` viraram visualmente idênticos ao selo base (as classes continuam, o JS as usa); o status vem do texto ("Pendente", "Entregue", "Cancelado", "Esgotado"). Botão de perigo virou contorno preto; erros, texto preto com rótulo mono "ERRO —".

## Decisões onde o Glein conflitou com a identidade anterior (e como resolveu)

- **Hero mantido, sem hero no Glein:** a home do Glein é só a grade, sem título. O briefing pedia display grande em grotesca 400, então o hero de texto ficou, em branco, Inter 400, sem itálico serifado.
- **Gap 10px, não "sem gutters":** o briefing dizia grade sem gutters; a medição no Glein original mostrou gap de 10px entre as fotos. Ficou 10px.
- **Cards uniformes 3:4, não mosaico:** o Glein usa mosaico de tamanhos variados; a vitrine precisa de cards comparáveis, então a grade ATELIER uniforme ficou.
- **Celular 1 coluna (≤520px), não 2:** o Glein usa 2 colunas no celular; nome + preço precisam da largura, então 1 coluna no celular e 2 no tablet.
- **Rótulo com text-shadow (desvio documentado):** o Glein não usa véu sobre a foto, mas as fotos das peças têm fundo claro e o rótulo branco precisa continuar legível — sombra suave preta só no texto (`0 1px 12px rgba(0,0,0,.45)`), sem véu na foto.
- **Gloock saiu:** a serifada display da v4.5 não existe no sistema Glein (grotesca + mono). Inter 400 virou a única grotesca.
- **Resumo sem ponto:** o ponto colorido da v4.6 saiu por inteiro; a origem dos dados vai só em palavras ("dados da loja" / "dados de demonstração"). O JS não toca mais no elemento `.dot`.
- **Toque mínimo 44px mantido:** o micro-padding 2px/6px do Glein não encolheu nenhum botão — acessibilidade acima do token.
- **Detector `default-font`:** o detector não conta mono como par de Inter (trata mono como fonte de código), então a regra nunca passaria num build fiel ao Glein (grotesca + mono por definição). Registrado em `.unslop-anything/chart.md` e silenciado em `config.json`, como as duas regras silenciadas na v4.6.
- **Mono local e publicação:** o push por snapshot do GitHub é só texto, então o `plex-mono-400.woff2` (binário) NÃO vai pelo caminho de publicação — o CSS carrega a pilha monospace do sistema como fallback e o arquivo precisa ser enviado por outro caminho quando publicar, senão o site ao vivo usa a mono do sistema.

## O que não mudou

Correção de estoque da v4.4/v4.6 (entregar baixa, voltar devolve, cancelar devolve, trava `stockDeducted`), pedido por etapas com QR, sync GitHub sem senha só produtos/estoque, pedidos só no aparelho, CSP, SEO/JSON-LD, fontes locais, mobile 44px, sem overflow, offline PWA. `assets/js/app.js` não foi alterado.

## Testes (`tests-v50/run-e2e-v50.js`, Playwright + Chromium headless, localhost, API do GitHub simulada)

- **15/15 passando, 0 falhando, zero erros de console e zero violações de CSP** (rodada final após corrigir um comentário do CSS que citava a fonte antiga e barrava o cenário 1; antes dela, 14/15). TDD: a suíte foi adaptada para v5.0 ANTES da implementação e rodada contra a v4.6 intacta — 11/15 (só o cenário visual e os 3 em cascata dele falharam, como esperado). Cobertura: vitrine Glein medida no navegador (cores, fontes, hairlines, raio 0, gap 10px, rótulo branco sobre a foto, CTA no hover, cabeçalho que some ao rolar), grade, filtros, busca, PDP, pedido por etapas com QR, entregar/reabrir/cancelar com estoque dinâmico, PDV, sync, offline, celular 390/320 sem overflow, admin completo, zero erros de console, zero violações de CSP. Prints em `prints/v50-*.png` (vitrine 1280/390, detalhe do card, PDP, pedido por etapas, admin 1280/390, 320, offline, pedidos, estoque antes/depois, confirmação de entrega).
- **Detector unslop-anything:** baseline v4.6 = 0 achados; v5.0 final = **0 achados** (2× `default-font` silenciados com justificativa registrada, ver acima).
- **Versão:** rodapés `v4.6 → v5.0` (admin e vitrine); cache do service worker v26 → v27 (`sw.js`); precache trocou `gloock-400.woff2` e `inter-500.woff2` por `plex-mono-400.woff2`. `node --check` OK nos JS alterados.
- **Pontos menores conhecidos:** cabeçalhos da tabela de Estoque no admin quebram em duas linhas em 1280px (mono é mais larga que Inter — "ESTOQUE" vira "ESTO / QUE"); o QR da confirmação do pedido continua abaixo da dobra em 1280×800 (herdado da v4.3); a entrega de pedido continua sem criar venda, então o valor não entra em "Vendas e Repasses do Dia" (pendência herdada da v4.4).

# Melhorias — v4.6: tratamento unslop-anything no front (vitrine + admin) (2026-12-12)

Trabalho local e NÃO publicado (o site ao vivo continua na v4.3). Tratamento com a skill unslop-anything (Dr. Unslopovich), a pedido do usuário ("refaça o front denovo com essa skills"). Diagnóstico: 21/24, caso leve — o front já era desenhado (ATELIER v4.5), com 52 achados do detector, todos minor. Nada muda na arquitetura nem na lógica: grade ATELIER, pedido por etapas com QR, correção de estoque da v4.4, sync GitHub sem senha só produtos/estoque, pedidos só no aparelho, CSP, SEO, fontes locais. Relatório completo da visita em `.unslop-anything/visits/2026-12-12-1251-vitrine-admin.md`.

## O que foi tratado

- **Travessões (em-dash, 24 achados):** removidos de todo o texto visível, a pedido do usuário (não gosta de hífen/travessão com cara de IA): faixa ("Retire na loja: o valor vai todo para a artesã"), lista sem-JS, rodapé, confirmação do pedido, subtítulos e confirmações do admin, página de Privacidade. Ficam: metadados/SEO (título, og, JSON-LD), comentários de código, "—" solitário como valor vazio e a régua do recibo impresso.
- **Meio-ponto em frases (template-punctuation, 1 achado do detector + os da mesma família):** viraram vírgula nas linhas de status e de detalhe ("1 vitrine, 2 salões e 1 estoque de apoio", "Caixa hoje: 0 vendas, R$ 0,00", "Classe A: Alto giro", ficha da peça verificada, barra do carrinho, selo de conexão). Ficam nas células de tabela, cabeçalhos de impressão, endereço e chip de usuário, onde o separador é estrutural.
- **Cartão com botão dentro de botão (achado do passeio, não do detector):** o cartão da grade era `article[role="button"]` com um `<button class="card-cta">` dentro — dois tab stops para a mesma ação e anúncio confuso no leitor de tela. A barra "Quero esta peça" virou `span` (o cartão continua sendo o controle, com Enter/Espaço); o esgotado é barrado pela classe `soldout` do cartão, não mais por `disabled`. Clique do mouse e hover continuam iguais.
- **Ponto de resumo só por cor (status-dot):** o ponto verde/dourado ao lado de "12 peças · 172 em estoque · 6 artesãs" era o único sinal de dado ao vivo ou de demonstração. Agora a origem vai em palavras ("dados da loja" / "dados de demonstração") e o ponto ficou só como decoração (`aria-hidden`).
- **Texto repetido:** o subtítulo do hero repetia o número do resumo ("12 peças feitas à mão com intenção" + "12 peças · ...") — ficou só "Feitas à mão com intenção", com a contagem no resumo. O subtítulo do Painel ("Boa gestão, bom artesanato...") era slogan sem informação e saiu; o subtítulo de Pedidos repetia a caixa de ajuda e saiu (a ajuda continua).
- **Barra de progresso com width animado (animate-layout):** agora cresce com `scaleX` (origem à esquerda); o JS escreve `scaleX(pct/100)` em vez de `width`.
- **Hover do botão principal (hover-scale):** saiu o `translateY(-1px)` no hover de "Quero esta peça" (PDP); ficou só a mudança de cor.
- **Alvo de toque do rodapé:** links do rodapé mediam 22px de altura; ganharam 2px de respiro (25,6px, acima do piso de 24px).
- **Exceções aceitas (chart):** as maiúsculas com tracking largo são marca ATELIER (o usuário pediu a referência) e ficam — 23 achados silenciados no `config.json`, sem edição; o selo "NEW" é calculado dos dados (60 dias + 3 mais recentes) e fica — 1 achado silenciado. "Collection" e "New" em inglês são vocabulário da referência.

## Testes (`tests-v46/run-e2e-v46.js`, Playwright + Chromium headless, localhost, API do GitHub simulada)

- **15/15 passando, 0 falhando, zero erros de console e zero violações de CSP** (mesma cobertura da v4.5, adaptada: o resumo agora diz "dados da loja", a barra do card esgotado é verificada por classe/ação em vez de `disabled`, o subtítulo do hero não carrega mais a contagem). Cobertura: grade, filtros, busca, PDP, pedido por etapas com QR, entregar/reabrir/cancelar com estoque dinâmico, PDV, sync, offline, celular 390/320 sem overflow, admin completo, zero erros de console, zero violações de CSP. Prints em `prints/v46-*.png`.
- **Versão:** rodapé `v4.5 → v4.6`; cache do service worker v25 → v26 (`sw.js`); lista de arquivos do precache não mudou.

# Melhorias — v4.5: front refeito no padrão ATELIER + estoque dinâmico mantido (2026-12-12)

Trabalho local e NÃO publicado (o site ao vivo continua na v4.3). O usuário achou que a v4.4 não tinha mudado o front de verdade porque a vitrine refeita manteve a estrutura do carrossel, e mandou a referência https://atelier-sdf9.b12sites.com/products/ (loja ATELIER, página "All Products"). Desta vez a mudança é ESTRUTURAL: a vitrine virou grade, o admin foi realinhado ao mesmo sistema visual, e a correção de estoque dinâmico da v4.4 continua intacta. Nada muda na arquitetura: sincronização continua pelo GitHub sem senha, só produtos e estoque; pedidos ficam em cada aparelho; nada de Firebase, Supabase, senha ou criptografia.

## A. Vitrine refeita — grade ATELIER (`landing.html`, `assets/css/landing.css`, `assets/js/landing.js`, reescritos do zero)

- **Estrutura nova:** faixa superior fina preta ("RETIRE NA LOJA — O VALOR VAI TODO PARA A ARTESÃ", frase verdadeira, nada de frete grátis inventado); cabeçalho off-white `#F5F3EE` com menu à esquerda, logo "Espaço Aracati" em Gloock central e ícones de linha fina à direita, que some ao rolar e volta ao subir (no celular vira hambúrguer); hero só de texto sobre bege `#F2F0EA` com eyebrow "COLLECTION", H1 itálico em Gloock "Todas as peças" e subtítulo "12 peças feitas à mão com intenção" + selo de resumo; filtros em pílulas entre linhas finas (ALL ativo preto com texto branco) + busca; rodapé preto com 5 colunas e "Visite a loja" com o endereço real (Terminal Rodoviário / Aracati · Ceará, sem telefone nem horário inventados).
- **Grade, sem carrossel:** desktop 4 colunas × 3 fileiras com as 12 peças na mesma página (margens ~104px, gap 32px), tablet 2 colunas, celular 1 coluna (≤520px). Card: foto 3:4 sem moldura nem sombra, categoria em caixa alta, nome em Gloock e preço em Inter lado a lado (~20px), artesã abaixo. Hover (desktop): zoom leve + barra branca "QUERO ESTA PEÇA" na foto, que abre o pedido; no celular o toque abre a PDP. Peça esgotada continua visível, dessaturada, com selo e botão desativado. Selo "NEW" dourado `#C9A961`: peça criada nos últimos 60 dias (`createdAt`, campo já existente) e entre as 3 mais recentes — sem o teto de 3, as 12 peças (todas de 2026-11-20) ganhariam o selo de uma vez.
- **Paleta restrita e quente:** `#F5F3EE`, `#F2F0EA`, dourado `#C9A961`, preto `#111111`, cinza médio; terracota só no aviso "Últimas unidades". Luxo por contenção, tipografia e fotografia — nada vibrante, sem gradiente roxo/azul. Fontes locais Gloock (o itálico do H1 é oblíquo sintetizado, pois só existe `gloock-400.woff2`) e Inter; nada de CDN. CSP, SEO/JSON-LD e `<noscript>` mantidos.
- **O que saiu:** o carrossel de tela única por inteiro — sem `#stage`, sala (`room/arch/bench/plinth`), marca d'água, faixa tecida, letreiro, motor de fileira (`layoutRow`, nós com `spin/img/cap`, voo da peça, parallax). PDP virou modal simples, sem animação de voo. Deep-link `#/peca/SKU` continua; a variante `#/peca/SKU/instant` da v4.4 não existe mais (não havia animação para pular).
- **Mantido:** camada de dados intacta — seed, IndexedDB, sincronização GitHub, sync entre abas, fallback JPG → WebP, pedido por etapas com QR e `stockDeducted: false`, link "Área do lojista". Fotos existentes reutilizadas, nenhuma imagem nova.
- **Bug real achado nos testes e corrigido:** em ≤820px o campo de busca ficava com 220px de altura — o `flex-basis: 220px` do `.search` virava altura quando a barra de filtros empilhava em coluna. Correção: `flex: none` no `.search` dentro do media query (o campo volta a 44px, governado pelo `height`).

## B. Admin realinhado (`index.html`, `assets/css/app.css`)

- Mesmo sistema visual da vitrine nova: fundo off-white `#F5F3EE`, superfícies `#FCFAF6` / bege `#F2F0EA`, preto `#111111`, dourado `#C9A961` só em detalhes (filetes, bordas, foco), títulos em Gloock, rótulos e botões em Inter caixa alta com tracking largo, pílulas ativas (abas, filtros, navegação) com fundo preto e texto branco. A pílula flutuante inferior continua, agora preta com item ativo off-white. Sidebar de marrom escuro para bege claro. Terracota `#B4551F` só no selo de pendentes (contraste 4,9:1) e na borda do selo Offline. Contraste AA verificado por cálculo. Tema escuro re-mapeado (pílulas ativas invertem para off-white com texto preto, por legibilidade).
- **Nenhuma lógica tocada:** `assets/js/app.js` não foi alterado — fluxos, PDV, Pedidos e a correção de estoque da v4.4 continuam exatamente como estavam.

## C. Estoque dinâmico da v4.4 — retestado e intacto

- Entregar baixa, voltar para pendente devolve, cancelar devolve quando baixou (trava `stockDeducted`), pedidos entregues antes da v4.4 sem a marca não devolvem, PDV sem duplicar com pedido, sync GitHub empurra a quantidade nova, pedido por QR baixa, offline funciona. A entrega NÃO cria venda (o valor não entra em "Vendas e Repasses do Dia") — pendência herdada da v4.4.

## Testes (`tests-v45/run-e2e-v45.js`, Playwright + Chromium headless, localhost, API do GitHub simulada)

- **15/15 passando, 0 falhando, zero erros de console e zero violações de CSP** (rodada final após a correção da busca; antes dela, 14/15 — só o cenário mobile 390 falhava, pela busca de 220px). Cobertura: grade 4 colunas com 12 cards, filtros, busca, PDP, hover, pedido por etapas com QR, entregar/reabrir/cancelar com estoque dinâmico, PDV, sync entre aparelhos, offline, celular 390/320 sem overflow, admin completo com pílula flutuante. Prints em `prints/v45-*.png`.
- **Versão:** rodapé `v4.4 → v4.5`; cache do service worker v24 → v25 (`sw.js`); lista de arquivos do precache não mudou.

# Melhorias — v4.4: estoque dinâmico nos pedidos + vitrine refeita (2026-12-12)

Trabalho local e NÃO publicado (o site ao vivo continua na v4.3). Duas partes: (A) correção do bug de estoque dos pedidos e (B) refação total do front da vitrine. Nada muda na arquitetura: sincronização continua pelo GitHub sem senha, só produtos e estoque; pedidos ficam em cada aparelho; nada de Firebase, Supabase, senha ou criptografia.

## A. Estoque dinâmico nos pedidos (`assets/js/app.js`, `assets/js/landing.js`)

- **Causa raiz:** "Marcar entregue" e "Voltar para pendente" só mudavam `status` e `deliveredAt` do pedido e salvavam só o registro do pedido (`idbPutOne('orders', o)`); o texto de ajuda dizia que o estoque não baixava sozinho e que a baixa era no PDV. O pedido nunca tocava em `piece.qty`.
- **"Marcar entregue" agora baixa o estoque** (`qty -= qty do pedido`), com pré-checagem antes do modal e revalidação na confirmação (o estoque pode ter mudado no PDV ou em outra aba entre abrir e confirmar). A confirmação mostra "O estoque da peça vai baixar de A para B un.". Peça inexistente ou estoque insuficiente bloqueia com toast claro e o pedido segue pendente. A tela de conclusão mostra "Estoque: Baixou de A para B un.".
- **"Voltar para pendente" devolve o estoque** (`qty += qty do pedido`), com confirmação mostrando a devolução. **"Cancelar pedido"** é novo (pendentes e entregues): status `cancelado`, some da contagem de pendentes e dos KPIs de pendentes, aparece no filtro (nova opção "Cancelados") e, se o estoque já tinha baixado por ele, o estoque é devolvido. Cancelado é terminal: só fica o botão Recibo. A tela de conclusão mostra "Estoque: Devolvido: voltou para X un." (ou "Sem mudança no estoque").
- **Idempotência obrigatória:** marca `stockDeducted` no pedido (`adjustOrderStock(o, mode)` com guarda síncrona `orderStockBusy` contra duplo clique). Entregar, reabrir ou cancelar nunca baixa nem devolve duas vezes, mesmo com duplo clique, recarga no meio ou reabertura repetida. Pedidos já entregues ANTES da v4.4 não têm a marca: reabrir ou cancelar um deles NÃO devolve estoque (ele nunca baixou), mas entregar de novo depois de reabrir baixa normalmente. Se a peça foi excluída depois da entrega, reabrir/cancelar só limpa a marca (nada a devolver) em vez de falhar. Se salvar o pedido falhar depois da baixa, o estoque volta (rollback) para não divergir.
- **Reflexo em tudo:** a peça alterada ganha `updatedAt` novo e vai para o IndexedDB com `idbPutOne('pieces', piece)` + `notifyDBChange`/`onLocalChange`, então a baixa aparece nos KPIs do Painel, na tela de Estoque, na vitrine ao vivo (peça esgotada quando zera) e sobe no catálogo do GitHub pelo caminho existente de push/fingerprint (sem reinventar o sync). **A entrega NÃO cria registro de venda** (só o estoque), então pedidos entregues não entram nos repasses do dia — ver pendência abaixo.
- **Textos e validação:** ajuda da tela de Pedidos reescrita (entregar baixa na hora; voltar/cancelar devolve); `sanitizeBackup()` aceita `cancelado` e preserva `stockDeducted`, `cancelledAt` e `source` (antes forçava `'landing'`); recibo térmico mostra "Cancelado: <data>" quando for o caso; novos pedidos já nascem com `stockDeducted: false` e `cancelledAt: null` (landing e importação por QR). KPIs de Pedidos agora são Pendentes / Entregues / Cancelados / Todos os pedidos; "Todos os pedidos" conta todos, incluindo cancelados.
- **Versão:** rodapé `v4.3 → v4.4`; cache do service worker v23 → v24 (`sw.js`).

## B. Vitrine refeita (`landing.html`, `assets/css/landing.css`, `assets/js/landing.js`)

- **Letreiro editorial:** kicker "Centro de Artesanato · Aracati — Ceará" com filetes terracota, marca gigante em Gloock ("Espaço Aracati.") e tagline "Peças feitas à mão pelo coletivo — o valor vai todo para a artesã.", tudo num `<header id="masthead">` (o CSS já esperava o invólucro; ele não existia no HTML e o letreiro ficava sem posição — corrigido aqui). Marca d'água gigante "feito à mão" ao fundo e faixa tecida (listras terracota/ocre) na base; textura de papel/tecido só com gradientes CSS (nada de data-URI, CSP intacta).
- **Índice da loja:** o painel de navegação virou índice editorial com contadores (`01`, `02`…) e seta `→` que desliza no item ativo; separadores tracejados ("costura") no painel e na ficha; pílula de resumo viva com ponto pulsante; vidro líquido CSS (`blur(20px) saturate(1.8)`) só na pílula flutuante e no botão de menu, nunca no conteúdo.
- **Ficha da peça:** moldura em arco (`border-radius:999px 999px 20px 20px`) nas fotos com fundo — nas 12 do catálogo o recorte sem fundo continua sem moldura, e o arco aparece quando a foto é de fundo cheio (peça criada sem recorte); card virou "ficha do ateliê" com kicker, linhas pontilhadas rótulo/valor e botão "Quero esta peça →" em terracota. A linha do tempo de abrir/fechar agora some o letreiro inteiro (antes o kicker e a tagline ficavam flutuando sobre a sala com a peça aberta).
- **Pedido por etapas:** navegação com linha de progresso e ponto atual em terracota; celebração com borda tracejada; QR com contorno tracejado. Fluxos intactos: busca, filtros por categoria, vista da peça, pedido por etapas com QR, "Área do lojista", selo de peças/estoque/artesãs, peça esgotada visível.
- **Celular:** painel vira folha inferior (bottom sheet) com alça, busca em primeiro lugar e categorias em pílulas roláveis; letreiro à esquerda sem competir com o menu. Dois defeitos de mobile encontrados pelos testes e corrigidos: (1) o campo de busca media 43px porque a borda inferior do invólucro roubava 1px da altura interna — agora tem 44px explícitos; (2) o botão de avançar do passo 1 nascia abaixo da dobra dentro do cartão rolável (45vh) e não era alcançável sem descobrir a rolagem — ao abrir o formulário o cartão agora rola sozinho até o formulário (no desktop não faz nada). O kicker do celular também foi ajustado para caber em 390px sem ficar escondido atrás do botão de menu.
- **Admin (cosmético):** botões de ação da tabela de Pedidos não quebram mais no meio da palavra ("Recib o") — `#ord-body td .btn` com `white-space: nowrap`.
- **Contrato do DOM preservado:** todos os ids e classes que `landing.js` usa continuam iguais; nenhuma constante de geometria mudou; `window.__landing` continua expondo o mesmo estado.

## Testes (`tests-v44/run-e2e-v44.js`, Playwright + Chromium headless, cópia local)

**14 de 14 cenários passando, zero erros de console, zero violações de CSP:** vitrine refeita 1280 (letreiro, marca d'água, faixa, índice, 12 peças, sw v24); entregar baixa exato (Vaso 22 → 20, Painel R$ 32.200,00, vitrine ao vivo 20, sem venda criada); reabrir devolve e entregar de novo baixa 1x, com recarga e duplo clique sem duplicar; cancelar pendente (estoque intacto, some dos pendentes, filtro Cancelados, recibo "Cancelado"); cancelar entregue devolve (Toalha 10 → 8 → 10); estoque insuficiente e peça excluída bloqueiam a entrega; PDV vende sem duplicar (Panela 30 → 25 → 22, só 1 venda nova); legado pré-v4.4 (reabrir/cancelar não devolvem, entregar de novo baixa normal); sync GitHub (entrega empurra qty 24 + `updatedAt` novo, aparelho B recebe 24); pedido por QR (Bolsa 14 → 13); offline (12 peças sem rede, pedido offline entrega 22 → 21); celular 390 (folha inferior, busca 44px, pedido por etapas); 320×568 sem rolagem lateral. Prints em `prints/v44-*.png` (landing 1280/390, PDP, pedido por etapas, confirmação de entrega, estoque antes/depois, pedidos com os três botões, pedido cancelado no filtro, offline, admin 390, 320).

## Achados dos testes (o que era bug de teste e o que era bug do app)

- **Bugs do app, corrigidos:** letreiro sem invólucro `#masthead`; kicker/tagline flutuando na vista da peça; busca com 43px no celular; botão de avançar abaixo da dobra no celular; botão "Recibo" quebrando no meio da palavra.
- **Bugs do teste, corrigidos (o app estava certo):** `waitForFunction` com `polling: 'raf'` não reavalia em aba em segundo plano (rAF limitado) — agora `polling: 100` + `bringToFront()` antes de mexer na vitrine; vendas de demonstração não existem quando a vitrine abre o banco primeiro (o `loadDB` só semeia com o banco vazio — comportamento pré-existente da v4.3, ver pendência); comparação de valores com espaço inquebrável (`R$ 32.200,00`) e regex de KPI sem levar em conta que o texto do cartão junta rótulo e número sem espaço (`Pendentes0R$...`); filtro de Pedidos vazando entre cenários (o cenário 4 deixa em "Cancelados") — as ações de linha agora fixam o filtro em "Todos" antes de procurar o pedido; o arco da moldura só existe em foto com fundo, então o teste verifica a regra no CSS e, ao vivo, na peça de teste sem recorte.

## Pendências para o usuário / publicação

- **Decisão em aberto — repasse de pedido entregue:** a entrega baixa só o estoque e NÃO cria venda, então o valor do pedido entregue não aparece em "Vendas e Repasses do Dia". Se o repasse da artesã deve contar o pedido entregue, é preciso criar a venda (ou outro lançamento) na entrega — Joao decide; nada foi mudado aqui.
- **Trade-off herdado da v4.3 (ainda vale):** a 1280×800 o QR do pedido fica abaixo da dobra dentro do card rolável — alcançável rolando o card, mas o cliente precisa rolar para ver o QR/código.
- **Senha inicial `admin123`/`operador123` em código:** bootstrap da primeira abertura, com troca obrigatória no primeiro login (herdado da v4.3).
- **Observado, sem mudar (pré-existente da v4.3):** se a vitrine abrir o banco antes do admin, as 3 vendas de demonstração nunca são semeadas (`loadDB` só semeia com peças/artesãos/vendas/usuários todos vazios, e o catálogo já traz as peças). Só afeta dados de demonstração; vendas reais não são afetadas.
- **Nada publicado:** aguardar aprovação das prints `v44-*` antes de publicar.

---

# Melhorias — v4.3: reformulação do front e do back, redundância e auditoria de segurança (2026-12-12)

Reformulação completa, feita localmente e NÃO publicada (o site ao vivo continua na v4.2). Front com as boas práticas aprendidas (@jorgedaweb, Arshan Adili, liquid glass) e back com redundância eliminada e auditoria completa de segurança estilo hacker. Nada muda na arquitetura: sincronização continua pelo GitHub sem senha, só produtos e estoque; pedidos ficam em cada aparelho; nada de Firebase, Supabase, senha ou criptografia.

## Front-end (`landing.html`, `index.html`, `assets/css/app.css`, novos `assets/js/landing.js` e `assets/css/landing.css`)

- **Script e estilo extraídos da landing:** o `<script>` e o `<style>` embutidos viraram `assets/js/landing.js` (1.611 linhas) e `assets/css/landing.css` (419 linhas), byte a byte idênticos ao original. Com isso a landing ganhou CSP igual à do admin (`default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://api.github.com; ...`). Verificado: zero violações de CSP, zero erros de console, pedido completo funcionando após a extração. O `<noscript>` com a lista de peças continua funcionando (corrigido um defeito pré-existente que a conversão expôs: a marca e o botão de menu cobriam o título do fallback).
- **Navegação que não parece feita por IA:** o menu inferior do admin virou pílula flutuante de liquid glass (`blur(20px) saturate(1.8)`, só na barra flutuante, nunca no conteúdo nem vidro sobre vidro), com item ativo em pílula terracota interna; ícones animam ao tocar (`iconPop`); KPIs entram em sequência; botão pulsa ao confirmar; toast de sucesso com ✓.
- **Pedido por etapas:** "Quero esta peça" agora é 1 Quantidade → 2 Nome → 3 Telefone (opcional), com navegação por pontos e "Passo X de 3". A validação do nome continua no JS ao enviar. Ao reabrir, o formulário volta ao passo 1.
- **Regra do Pico-Fim:** pedido confirmado, venda registrada no PDV, pedido entregue e pedido lido por QR ganham tela de conclusão própria (`.done-screen`: check com animação, resumo do feito em linhas rótulo/valor, ações), em vez de só um toast e retorno seco. A tela de venda mantém o destino anterior ("Ver repasses do dia") a um toque.
- **Cores (60-30-10):** 60% creme, 30% superfícies/marrom, 10% terracota; harmonia análoga quente, sem tema frio, sem gradiente roxo/azul. Botões "Quero esta peça" e "Enviar pedido" agora preenchidos em terracota `#b4551f` (branco sobre ele dá 4,9:1, acima do AA; o `#c65a1e` anterior dava 4,3:1).
- **Login simplificado:** sem abas, slogan decorativo removido, botão Entrar em destaque (52px), campos com `enterkeyhint`, privacidade/LGPD como linha própria de 44px, cartão ao alcance do polegar no celular.
- **Versão visível:** rodapé `v4.2 → v4.3`.

## Back-end (`assets/js/app.js`, `assets/js/github-sync.js`, `sw.js`)

- **Redundância eliminada:** troca de senha, câmera/QR, impressão, exportação, selo de conexão, botões do sync e formatação de datas/números centralizados em funções únicas (antes o mesmo código copiado em 2 a 4 lugares). Código morto removido (`idbPutAll`, campos e variáveis sem uso, resto de `email` da era anterior).
- **Sincronização mais segura e idempotente:** catálogo remoto agora passa por `sanitizeRemoteCatalog()` (whitelist por campo, tipo e limite; sem id/SKU válido o registro é descartado; ids duplicados ficam com o maior `updatedAt`); `updatedAt` remoto é travado no presente (+5 min de folga); `photoUrl` só aceita URL pública do próprio site (`data:` proibido); retry com backoff mantido; token do GitHub validado por `isValidGhToken()` (só `ghp_`/`github_pat_`, igual ao link de um toque); nome de arquivo de foto sanitizado com teto de 2 MB.
- **Service worker:** cache v22 → v23; `landing.js` e `landing.css` entraram no precache (sem eles a landing poderia abrir sem estilo/JS se o usuário ficasse offline entre a ativação e a primeira visita).

## Auditoria de segurança — 13 achados, todos corrigidos (detalhes em `SECURITY.md`)

- **Alta:** (F1) catálogo remoto entrava no IndexedDB sem validar nada — agora sanitizado; (F2) `updatedAt` remoto no futuro venceria o last-write-wins para sempre — agora travado no presente.
- **Média:** (F3) `photoUrl` só conferida como texto — agora allowlist do próprio site; (F4) bloqueio de login global travava todos os usuários após 5 erros — agora por usuário; (F5) token aceitava qualquer texto com 20+ caracteres — agora só formato válido de token do GitHub; (F6) QR da câmera sem limites — agora quantidade e valores com teto e textos cortados; (F7) bug real: opção `silentRemote` de `runFullSync` era ignorada por erro de assinatura — chamadas unificadas.
- **Baixa:** (F8) "Apagar meus dados" não apagava a chave que religava o sync — agora centralizado em `eraseLocalState()`; (F9) nome de arquivo de foto sem sanitização nem teto; (F10) ids `__proto__`/`constructor`/`prototype` rejeitados; (F11) `Math.random()` trocado por `crypto.getRandomValues` na geração de ids.
- **Sem achado:** XSS (todos os `innerHTML` passam por `esc()`); PBKDF2 100 mil rodadas + comparação timing-safe + sessão 12 h; token só em `localStorage`, nunca em código, catálogo, backup ou logs; `data/catalog.json` sem nenhum dado de cliente; SW com `/data/*` rede primeiro e sem `skipWaiting` automático.
- **Varredura de segredos:** zero segredos no código (as únicas ocorrências de `ghp_`/`github_pat_` são o validador). Zero menções a Firebase/Supabase no código.

## Defeitos encontrados nos testes e corrigidos

- Fontes em `landing.css` apontavam para `assets/fonts/...` (404 após a extração) — corrigido para `../fonts/...`.
- Botões `#want` e `#close` da landing com ~33px no desktop — agora `min-height:44px`.
- `TypeError` ao concluir pedido quando a leitura assíncrona de pedidos resolvia depois da tela de conclusão substituir `#view` — guarda de nulidade em `draw()`.
- Card do PDP no desktop sem teto nem rolagem: com a caixa de celebração ele passava de 1280×800 — agora `max-height:calc(100vh - 32px)` com rolagem.

## Testes (`tests-v43/run-e2e-v43.js`, Playwright + Chromium headless, cópia local)

**16 de 16 cenários passando, zero erros de console, zero violações de CSP:** landing com 12 peças, pedido por etapas com QR, reset da etapa, login admin, venda no PDV com baixa de estoque, pedido entregue, pedido por QR, sync entre dois aparelhos (com e sem token), token validado, catálogo remoto envenenado, bloqueio por usuário, offline, celular 390×844 e 320×568 sem rolagem lateral, fontes offline com zero requisições externas. Prints em `prints/v43-*.png` (landing 1280/390, admin 1280/390, PDV, pedido, etapas, venda concluída, pedido entregue, pedido lido, offline, 320).

## Pendências para o usuário / publicação

- **Trade-off (decisão do usuário):** a 1280×800 o QR do pedido fica abaixo da dobra dentro do card rolável — tudo é alcançável rolando o card, mas o cliente precisa rolar para ver o QR/código. Alternativa: enxugar a caixa de celebração para o QR ficar sempre visível.
- **Senha inicial `admin123`/`operador123` em código:** é o bootstrap da primeira abertura, com troca obrigatória no primeiro login. Não dá para remover sem quebrar o primeiro acesso — decisão do usuário se quiser outro mecanismo.
- **Limitações honestas que permanecem:** login local não protege dados contra quem tem o aparelho físico; dados sem criptografia em repouso; backup contém os hashes PBKDF2; sem 2FA; `frame-ancestors` não funciona por `<meta>` no GitHub Pages; a landing não tinha CSP antes desta versão (resolvido aqui pela extração).

---

# Melhorias — v4.2: correções da auditoria das skills novas (2026-12-08)

Auditoria com as skills novas (`webapp-testing`, `frontend-design`, `ui-ux-pro-max`, `seo-audit`, `copywriting`) sobre a v4.1 ao vivo, e correção de tudo o que ela achou. Nada muda no funcionamento: os pedidos continuam só no aparelho, a sincronização continua só de produtos e estoque pelo GitHub, e a peça de teste "Vaso de cerâmica (cópia)" continua no catálogo.

- **Sobreposição no desktop (`landing.html`):** a legenda da peça da borda esquerda cobria o link "Área do lojista" em 1280×800. O link saiu do canto inferior esquerdo e foi para dentro do painel de navegação (ao lado de "Visite a loja"), onde nenhuma legenda alcança. No celular o painel vira menu e o link flutuante continua lá, como antes.
- **Textos desatualizados (`index.html`):** o rodapé dizia v3.2.0 (agora v4.2); a tela de login anunciava usuário admin e senha admin123 (a dica saiu — a senha de exemplo não vale mais); o banner de consentimento dizia que os pedidos "chegam pela planilha do coletivo no Google" (agora diz que ficam só neste aparelho, para serem lidos na loja).
- **Fontes offline (`landing.html`, `assets/fonts/`):** Gloock e Inter vinham do Google Fonts e falhavam sem internet. Os arquivos woff2 (Gloock 400, Inter 400 e 500, só o subconjunto latino) agora moram em `assets/fonts/` e o CSS usa `@font-face` local — a vitrine mantém a tipografia projetada mesmo sem rede. Nada de CDN.
- **Imagens (`assets/img/`, `landing.html`, `sw.js`):** os 12 recortes PNG (10 MB) viraram WebP qualidade 85 (1,3 MB, 87% menor, com transparência). As referências trocaram para `.webp`; o fallback continua sendo a foto JPG emoldurada quando o recorte falha. As imagens das cópias fora da tela carregam com `loading="lazy"` e o pré-carregamento inicial só busca as peças visíveis — quando uma imagem carrega ao entrar na tela, a fileira é remedida com a proporção real. Os PNGs originais ficam no repositório como matrizes.
- **Manifesto (`manifest.webmanifest`, `index.html`):** `theme_color` e `background_color` saíram do marrom escuro (#2a1d15) para o creme da vitrine (#f6efe4); `start_url` agora é `./landing.html` — o app instalado abre na vitrine, não na tela de login.
- **SEO e visita (`landing.html`, `robots.txt`, `sitemap.xml`):** título com 60 caracteres e descrição com 156, com "Aracati/CE" e "peças artesanais"; Open Graph + Twitter Cards, canonical e JSON-LD (LocalBusiness com endereço e ItemList com as 12 peças e preços); `robots.txt` e `sitemap.xml` novos; `<noscript>` com a lista de peças e o endereço para quem está sem JavaScript (e para os buscadores); bloco "Visite a loja" no painel, com o endereço vindo das configurações. Horário de funcionamento e telefone da loja não constam no projeto — não foram inventados; falta confirmar com o coletivo.
- **Service worker (`sw.js`):** cache v21 → v22; a lista agora inclui as fontes woff2, as fotos WebP, `robots.txt` e `sitemap.xml`, e não inclui mais os PNGs recortados.
- **Testes (`tests-v42/test-v42.js`, Playwright + Chromium em cache, cópia local em localhost):** fumaça completa passando — landing carrega 12 peças, busca "cerâmica" filtra as 2 peças da categoria, PDP abre, pedido completo gera QR (#W9NZAS no teste), celular 390×844 e 320×568 sem rolagem para o lado, menu abre, admin carrega até o login sem autenticar. Sem sobreposição em 1280×800 nem 1440×900 (link do lojista dentro do painel, clicável); fontes Gloock e Inter carregam com a rede externa bloqueada e nenhuma requisição sai para o Google Fonts; 0 imagens com erro (as "incompletas" no teste são o lazy loading adiando cópias fora da tela, que carregam ao rolar); meta tags, JSON-LD (12 produtos), `robots.txt` e `sitemap.xml` conferidos; zero erros de console, exceto as 6 tentativas da sincronização à API do GitHub, que falha sem internet neste ambiente e cai para os dados locais, como projetado. Prints em `prints/v42-*.png`.

---

# Melhorias — v4.0: sincronização entre aparelhos pelo próprio GitHub, sem senha (2026-12-07)

A pedido do usuário, a v3.3.0 com senha foi cancelada antes de publicar — nada de senha no catálogo. A sincronização usa só o que já existe: o próprio repositório do coletivo no GitHub Pages. Peça cadastrada no admin aparece na vitrine de todo aparelho com internet; sem internet, cada aparelho continua funcionando com o que já tem salvo.

- **Catálogo compartilhado (`data/catalog.json`):** peças, artesãs, rodízios e dados da loja num só arquivo no repositório, em texto aberto. É tudo dado que a vitrine já mostra publicamente — sem senha, sem criptografia. Qualquer aparelho lê esse arquivo pelo site publicado, sem login, e junta com o banco local (IndexedDB), que continua sendo o cache offline. A última escrita vence por registro (`updatedAt`), com tombstone na exclusão — igual à v3.2.0. Vendas e repasses ficam no aparelho onde foram feitos; o estoque (quantidade) sincroniza pelo catálogo.
- **Pedidos ficam só no aparelho onde foram feitos (não sincronizam):** o pedido da vitrine é salvo no banco local do aparelho do cliente e aparece no admin do mesmo aparelho, com recibo automático, como antes. Pedido feito na vitrine de outro aparelho chega ao admin pelo código QR: a confirmação do pedido mostra o QR e, na tela de Pedidos, o botão “Ler pedido por QR” lê o código com a câmera (ou cola os dados copiados). O caminho por formulário do Google e planilha saiu nesta versão: ele exigiria expor o link da planilha no arquivo público. O telefone do cliente nunca sai do aparelho dele.
- **Envio pelo admin (`assets/js/github-sync.js`, substitui `cloud-sync.js`):** o aparelho do admin envia as mudanças pela API de conteúdo do GitHub, com um token fino que o lojista cola uma única vez nas Configurações. O token fica guardado só nesse aparelho (localStorage) e nunca vai para o código publicado nem para as cópias de segurança. Sem token, o aparelho só recebe (o que já basta para a vitrine). Fotos novas sobem para `assets/img/` pela mesma API e o catálogo guarda só a URL pública.
- **Firebase removido:** `cloud-sync.js`, `firebase-vendor.js`, `firebase-config.example.js`, `firebase.json`, `firestore.rules` e `storage.rules` foram apagados do repositório (e da lista do service worker). Nada no site publicado referencia mais o Firebase; a trava de segurança (CSP) agora só libera a API do GitHub. O login local admin/operador continua separado e nunca vai para a nuvem.
- **Service worker (`sw.js`):** versão do cache atualizada de v15 para v20; `data/catalog.json` é rede primeiro (o cache-first serviria o catálogo velho e as peças novas não apareceriam).
- **Testes (`tests-sync-gh/`):** suíte E2E com `playwright-core` e API do GitHub simulada; cobre envio e leitura do catálogo entre dois aparelhos, foto, venda com baixa de estoque, pedido só no aparelho (não sincroniza), pedido por QR, funcionamento offline e sem token, catálogo público em texto aberto sem nenhuma senha, funcionamento sem transbordamento no celular e zero erros de console. 9 de 9 cenários passando.
- **Correção de transbordamento no celular (`assets/css/app.css`):** o banner do lembrete de cópia de segurança no Painel Geral passava 6px da tela a 390px (os botões “Fazer cópia agora” e “Lembrar depois” não cabiam lado a lado). As ações do banner agora podem encolher e os botões quebram de linha.
- **O que falta para funcionar de verdade:** colar o token do GitHub nas Configurações do admin (o campo já está lá, com o passo a passo). Sem o token, os aparelhos já recebem as peças — só não enviam.

---

# Melhorias — v3.2.0: sincronização entre aparelhos com Firebase (2026-12-07)

O que era só de um aparelho agora vai para a nuvem quando o coletivo entra com a conta dele: peça cadastrada num aparelho aparece na vitrine do outro, venda baixa o estoque em todo lugar e pedido feito na landing chega no admin do outro aparelho com o aviso sonoro. Tudo validado contra os emuladores locais do Firebase com 8 de 8 cenários E2E passando em Chromium headless (dois perfis simulando dois aparelhos), zero erros de console. Sem o arquivo de configuração do Firebase, o aplicativo continua exatamente como antes, só local e offline: a sincronização fica desligada e nada é enviado.
- **Adaptador de sincronização (`assets/js/cloud-sync.js`, novo):** usa as mesmas funções de persistência (`loadDB`/`saveDB`) e o IndexedDB continua como cache offline. Sincroniza `pieces`, `artisans`, `cycles`, `orders`, `sales` e `saleItems`; nunca `users`, `settings` nem `popsChecklists`. Cada registro ganha `updatedAt`; peças, artesãs e ciclos usam última escrita por registro com tombstone na exclusão; pedidos e vendas usam união por `id` e nunca são apagados no merge. Mudança da nuvem chega em tempo real (`onSnapshot`) pelo mesmo caminho da sincronização entre abas, e pedido novo toca o mesmo alerta. Offline tudo funciona e sincroniza ao voltar a internet.
- **Fotos (`cloud-sync.js`):** foto enviada como data URL vai para o Storage (`photos/<peça>/...`) e só a URL (`photoUrl`) fica no documento do Firestore, que nunca passa de 1 MB nem contém data URL; a foto local continua guardada para mostrar offline.
- **Conta do coletivo (`assets/js/app.js`, Configurações):** login separado do login local admin/operador, com e-mail e senha do Firebase Auth, sessão persistida e botão de sair, mais o estado da nuvem (desligada, offline, conectada, sincronizando) e a hora da última sincronização. A landing não tem tela de login: só sincroniza se já houver sessão do coletivo no mesmo navegador.
- **SDK embutido (`assets/js/firebase-vendor.js`, novo, 672 KB):** pacote do Firebase (`app`, `auth`, `firestore`, `storage`) gerado com esbuild fora do repositório, sem depender de CDN na primeira carga; o PWA continua abrindo offline.
- **Regras (`firestore.rules`, `storage.rules`, `firebase.json`, novos):** só contas autenticadas leem e escrevem as 6 coleções, com `updatedAt` numérico obrigatório e sem apagar pedidos; fotos só de contas autenticadas, até 5 MB, só imagem. Sem seção `hosting`: o site continua no GitHub Pages.
- **LGPD (`index.html`, `assets/js/app.js`):** banner, página de privacidade e modal pré-login explicam que, com a sincronização ligada, nomes e telefones dos pedidos ficam também na nuvem (Firebase/Google), com acesso só à conta do coletivo; desligada, tudo continua só no aparelho.
- **Testes (`tests-v320/`, novo):** suíte E2E reutilizável com `playwright-core` e emuladores locais (Auth 9099, Firestore 8080, Storage 9199), projeto `demo-espaco-aracati`; cobre os 8 cenários, incluindo offline e funcionamento sem nuvem.
- **Service worker (`sw.js`):** versão do cache atualizada de v14 para v15, com `firebase-vendor.js` e `cloud-sync.js` no cache; requisições externas (Firebase/emuladores) não passam pelo cache e `firebase-config.js` é tratado com rede primeiro e resposta vazia quando ausente.
- **O que falta para funcionar de verdade:** criar o projeto Firebase no console, gerar `assets/js/firebase-config.js` e criar a conta do coletivo no Auth. Sem esses três passos, o aplicativo publicado funciona igual a antes, sem sincronização.

---

# Melhorias — v3.1.6: zoom suave de seleção nas peças da vitrine (2026-12-07)

Zoom de seleção estilo tela de personagem de videogame na landing, verificado em Chromium headless em 320×568, 390×844, 768×1024 e 1280×720: sem transbordamento horizontal em nenhum tamanho, vista aberta continua funcionando e zero erros de JavaScript. 24 de 25 verificações passaram ao vivo; a restante foi provada pela regra no CSS e pelo efeito medido.
- **Zoom ao passar o mouse (`landing.html`):** quando o mouse passa por cima de uma peça, a moldura cresce para 1,06 com transição suave de 0,45 s na curva iOS já usada no projeto, e ganha uma sombra mais quente; em recorte sem fundo o brilho acompanha o formato da foto. Só transform e sombra — sem recalcular layout e sem tocar na lógica de dados vivos, pedidos, preços ou estoque.
- **Peça central em destaque (`landing.html`):** a peça mais próxima do meio da tela ganha a classe `is-center` (calculada em `layoutRow()`, só quando a peça central muda) e fica com zoom leve de 1,03 e brilho discreto — o efeito existe também no celular, onde não há mouse. Teclado também destaca a peça com foco (`:focus-visible`, 1,06).
- **Ressalva do teste de hover:** o Chromium headless desta máquina relata que o aparelho não tem mouse (`hover: none`), então a regra dentro de `@media (hover:hover)` não dispara no teste ao vivo — o mesmo vale para o botão "Quero esta peça", que usa o mesmo padrão. A regra foi conferida no CSS e o efeito foi medido com as mesmas declarações: `matrix(1.06, 0, 0, 1.06, 0, 0)` com o mouse sobre a peça.
- **Service worker (`sw.js`):** versão do cache atualizada de v13 para v14.

---

# Melhorias — v3.1.5: link do lojista legível em tela de 320px (2026-12-07)

Verificação independente da landing publicada (v3.1.4, sw v12) em Chromium headless, em 320×568, 360×640, 390×844, 768×1024 e 844×390: sem transbordamento horizontal em nenhum tamanho; menu compacto de 44px; peças grandes e centralizadas no retrato; título da vista aberta inteiro; card completo com preço, artesã e botão "Quero esta peça" de 44px; formulário de pedido com campo de 44px e botão "Enviar pedido" alcançável por rolagem do card; pedido de teste gravado no IndexedDB (0 → 1); zero erros de JavaScript. 64 de 65 verificações passaram.
- **Link "Área do lojista" coberto em 320px (`landing.html`):** em telas de até 380px de largura, a pílula de resumo ("12 peças · 172 em estoque · 6 artesãs", canto inferior direito) cobria o final do link do lojista ("Área do lojista", canto inferior esquerdo). O link agora fica acima da pílula nessas telas (`bottom: 54px`), inteiro e legível, sem tocar na legenda da peça. Revalidado em 320×568 e 360×640 (9/9).
- **Service worker (`sw.js`):** versão do cache atualizada de v12 para v13.

---

# Melhorias — v3.1.4: acabamento final, produtos do admin na landing, som de pedido e menos avisos (2026-12-07)

Acabamento final sobre a v3.1.3, com auditoria completa em 4 tamanhos (1280×720, 1280×900, 390×844, 844×390) e verificação ponta a ponta em Chromium headless:
- **Título da vista aberta (`landing.html`):** teto por `vh` (`min(222u, 18vh)`) e checagem vertical em `fitTitle()` — "Bolsa de palha" e nomes curtíssimos cabem inteiros em 1280×720 sem quebrar telas altas nem celular.
- **Paisagem curta no admin (`assets/css/app.css`):** sidebar vira gaveta em telas baixas (até 500px de altura) — sem overflow horizontal em 844×390, com "Sair" visível; pílula do usuário não trunca mais ("admin" inteiro em 390px).
- **Banner LGPD compacto (`assets/css/app.css`):** 62px em paisagem curta e 130px no retrato, com botão de 44px.
- **Produtos do admin na landing (`landing.html`):** peça cadastrada no admin (com foto, preço e estoque) aparece na vitrine ao vivo, sem recarregar, via `BroadcastChannel`. Peça sem estoque fica na fileira com selo "ESGOTADO" bem visível, foto esmaecida, preço tachado e botão desabilitado — preserva animação, links diretos e encomendas.
- **Aviso sonoro de pedido (`assets/js/app.js`, `index.html`):** quando a landing recebe um pedido, o admin aberto toca um toque curto (Web Audio API, sem arquivo externo) e o selo de pendentes sobe. Áudio desbloqueado na primeira interação; botão de mudo no topo e em Configurações, salvo em `db.settings.soundMuted`.
- **Menos avisos (`assets/js/app.js`):** de 63 para 39 `toast()` — saíram os triviais ("Modo escuro ligado", "X no carrinho", "Marcada como impressa", "Foto pronta" etc.). Ficam erros, venda registrada, pedido entregue, backup e senha trocada. Erro nunca fica silencioso.
- **Mobile e acessibilidade:** alvos de toque de 44px, `:focus-visible`, `aria-modal`, ativação por teclado na fileira, `aria-invalid` no formulário de pedido; `applyTimeline()` com cache de nós e `resize` com debounce.
- **Service worker (`sw.js`):** versão do cache atualizada de v11 para v12.

---

# Melhorias — v3.1.3: correções visuais da vitrine e do Painel Geral (2026-12-07)

Correções aplicadas sobre a v3.1.2 para os defeitos visíveis nos prints e verificação ponta a ponta em Chromium headless:
- **Vista aberta da peça (`landing.html`):** removido o elemento `#bench .throw`, que aparecia como um retângulo cinza solto sobre o banco à esquerda e invadia o subtítulo da artesã. O banco agora permanece limpo e arquitetônico, preservando o arco, o plinto, o voo em elemento único e o card completo da peça (desktop e mobile).
- **Cabeçalho da vitrine (`landing.html`):** `#brand`, `#summary`, `#nav` (desktop), `#menu-btn` (mobile) e `#admin-link` não começam mais com `opacity: 0` esperando `preloadImages()` (que podia travar por até 6 s em rede lenta). O cabeçalho aparece desde o primeiro quadro após os dados carregarem; a animação de subida de entrada fica só na fileira de peças, e `preloadImages()` apenas reajusta proporções ao finalizar.
- **Painel Geral acima da dobra (`assets/js/app.js`, `assets/css/app.css`):** compactada a caixa de ajuda ("O que fazer aqui") e o cabeçalho do painel, e movido o lembrete de cópia de segurança para logo abaixo da grade de KPIs como um banner horizontal compacto. Em 1280×720 os 4 KPIs (Valor em estoque, Vendas do mês, Repasses do mês e Repasses do dia) e o banner de backup aparecem inteiros na primeira tela sem rolar, mantendo contraste AA/AAA.
- **Entrada do painel sem desbotamento (`assets/css/app.css`):** substituído o fade escalonado por filho (`.view-enter > *` partindo de `opacity: 0` com atrasos em cascata) por uma transição única rápida (`viewIn`, 140 ms) sem transparência excessiva, evitando cartões desbotados na troca de tela.
- **Service worker (`sw.js`):** versão do cache atualizada de v10 para v11.

---

# Melhorias — v3.1.2: sincronização entre abas, pedidos protegidos e animações (2026-12-07)

Dois defeitos reais, reproduzidos em teste antes de corrigir:
- Vender numa aba não atualizava outra aba já aberta (o estoque parecia não
  baixar). Agora as abas se avisam por `BroadcastChannel` (com o evento
  `storage` de reserva) e a outra aba relê o banco e redesenha a tela sem
  recarregar — e sem fechar modal aberto nem apagar o que estava digitado.
  A vitrine faz o mesmo: o estoque do card aberto atualiza ao vivo.
- Um `saveDB()` do admin apagava pedidos feitos na landing enquanto o admin
  estava aberto (o `orders` era substituído pela cópia em memória, sem o
  pedido novo). Agora `orders` e `sales`/`saleItems` são unidos com o que
  está no banco (a memória vence nos ids que ela conhece; o resto é
  preservado). Peças continuam sendo substituídas por inteiro, para uma
  peça apagada não voltar. Restaurar backup e voltar aos dados de exemplo
  continuam substituindo tudo, de propósito.
- `saveDB()` não falha mais em silêncio: loga o erro, tenta de novo após
  1 s, usa o localStorage de reserva e mostra um aviso na tela.
- Animações: a fileira da vitrine agora se move só com `transform` (sem
  reflow por quadro), o card entra suave e os botões respondem ao toque; no
  admin, o menu lateral e o fundo têm fade e o modal sobe de baixo no
  celular. `FLING_TAU`, a janela de 120 ms, a curva iOS e
  `prefers-reduced-motion` não mudaram.
- O reload do service worker e o botão "Atualizar agora" esperam as
  gravações por até 8 s (antes 3 s / 1,5 s). Cache do service worker v9 → v10.
- Verificado em Chromium headless (16 testes E2E, 0 falhas): login, venda no
  PDV com baixa de estoque, sincronização entre abas, pedido da landing
  sobrevivendo ao `saveDB()`, vitrine ao vivo, modal preservado, QR,
  recibo e abertura offline. `finishSale()` não foi alterado.

# Merge v3.1.1 reaplicada (2026-12-06)

A v3.1.1 do AntiGravity estava só no clone (base `c6b6cfc`) e ficou para trás:
depois dela vieram Pedidos (v3.2), liquid glass (v3.3) e a galeria clara.
Ela foi reaplicada por merge de 3 vias sobre a versão atual — nada do que
veio depois foi perdido: Pedidos (`orders`, IndexedDB v2), `sw.js` v8 com
`landing.html` no cache e a landing continuam intactos. Conflitos resolvidos
a favor da versão atual estão descritos no relatório do merge. Abaixo, as
notas originais da v3.1.1, seguidas das notas das versões anteriores.

## Correção encontrada na verificação do merge (2026-12-06)

- **Perda das vendas de demonstração no primeiro carregamento (corrigido):** o
  `saveDB()` inicial era interrompido pelo reload do service worker
  (controllerchange) e as 3 vendas de demonstração (R$ 1.240,00) sumiam, porque
  o `idbReplace` limpava o store numa transação e gravava noutra — um reload
  entre as duas deixava o store vazio. Agora o `idbReplace` limpa e grava na
  mesma transação (atômico: ou grava tudo ou não grava nada) e o reload do
  `controllerchange` espera as gravações pendentes terminarem (máx. 3 s).
  O mesmo valia para qualquer `saveDB()` durante uma atualização do app.

---

# Melhorias — v3.1.1 (Revisão completa, 2026-12-06)

Revisão integral em cima da v3.1 (`c6b6cfc`), conferindo as 10 frentes do
ciclo e corrigindo falhas reais encontradas no código, no celular, na
acessibilidade, na segurança, no PWA e no acabamento visual.

## O que foi corrigido e elevado nesta revisão (v3.1.1)

- **PWA (Service Worker v5):** corrigido bug crítico em `sw.js` onde `self.skipWaiting()` rodava automaticamente no `install` e impedia o banner `#update-banner` de aparecer; adicionada pílula `#topbar-offline` visível no celular quando cai a internet (mesmo com o menu lateral fechado); adicionado evento `appinstalled`.
- **Mobile primeiro:** corrigido bug em que `enhanceTables()` não rodava de novo após buscar, filtrar ou abrir o carrinho no PDV (quebrando os cartões mobile); adicionados backdrop, botão fechar, `aria-expanded` e `Esc` na gaveta lateral; movido `.update-banner` acima da barra inferior (`≤820 px`); card de gestão de usuários em largura total (`.card-full`).
- **Acessibilidade (WCAG 2.2 AA):** corrigido contraste dos botões primários no modo escuro (era 3,22:1, agora ≥ 4,93:1); adicionados focus trap, `aria-labelledby` e restauração de foco em modais; removido `<h1>` duplicado da barra lateral; adicionados `aria-current="page"` no menu inferior, `aria-current="step"` nos fluxos guiados, `role="tablist"`/`aria-selected` nas abas, `aria-pressed` e marcador visual `✓` nas formas de pagamento, `role="progressbar"` nas rotinas, e associação de erros de formulário (`aria-invalid` + `aria-describedby` + foco automático).
- **Design artesanal (Ateliê Editorial Aracati — padrão MotionSites):** tipografia serifada com tracking editorial e `tabular-nums` em todos os valores; herói do Painel em duas colunas com selo de repasse 100% artesanal; faixa tecida multicolorida com trama diagonal sutil; sombras em camadas com brilho de borda superior; animações curtas de 150–260 ms com curva `cubic-bezier(.22, 1, .36, 1)` e zero glassmorphism/gradiente roxo.
- **Fotos, Artesãs, PDV, QR e Backup:** trava de salvamento e status durante compressão de foto + rejeição de imagem corrompida; busca, filtro por técnica e KPIs em `#/artesaos`; stepper `−`/`+` (44 px), barra rápida do carrinho e rateio proporcional de desconto nos repasses no PDV; centralização exata do QR Code no canvas, impressão das etiquetas filtradas e linha de corte térmica 72 mm; botão "Mostrar/Ocultar" nos campos de senha; endurecimento de `sanitizeBackup`, `cleanPhoto`, `csvEscape` e sessão 12 h (detalhes em `SECURITY.md`).

---

# Melhorias — v3.1 (Parte 2, 2026-12-06)

Sessão de melhorias no app inteiro, em cima da v3 (fotos nas peças).
Regras seguidas: não remover funções nem dados de demonstração; não
quebrar login, PDV, fotos, IndexedDB, modo escuro, PWA offline ou a
segurança da v2/v3; linguagem simples em todo texto novo visível.

## O que foi avaliado

Revisei o app inteiro (todas as 10 páginas + login, Configurações e
Privacidade), o CSS, o service worker e os testes da v2 e da v3. As
frentes com mais valor para quem usa o app no balcão eram: não dava
para cadastrar artesãs nem usuários pela tela; o QR da etiqueta não
era um QR de verdade; imprimir etiqueta saía no formato de página
comum; ninguém lembrava de fazer cópia de segurança; e não havia
aviso quando saía uma versão nova do app.

## O que foi aplicado (e por quê)

### 1. Artesãs e artesãos — tela própria (`#/artesaos`)
- **Por quê:** só existiam as 6 pessoas de demonstração, fixas no
  código. Sem cadastrar quem faz as peças, o coletivo não cresce.
- **O que faz:** listar (com quantas peças, unidades e valor em
  estoque cada pessoa tem), cadastrar, editar e excluir. Cadastrar e
  editar são para quem está logado (admin ou operador); excluir é só
  para admin. Não dá para excluir quem ainda tem peça ou venda
  registrada — a peça ficaria sem dono, então o app explica e bloqueia.
- Campos: nome, técnica principal, telefone (opcional) e ano em que
  começou (opcional, 4 números). O texto avisa para não cadastrar CPF
  ou endereço. O formulário de peça continua igual; a lista de
  artesãs aparece também no Painel ("Ver artesãs e artesãos").

### 2. Gestão de usuários — em Configurações (só admin)
- **Por quê:** só existiam `admin` e `operador`, e a tela dizia que
  criar usuário ficaria "para a próxima versão". O coletivo precisa
  dar acesso a mais gente — e tirar o acesso de quem sai.
- **O que faz:** criar usuário (nome, papel e senha temporária),
  trocar a senha de alguém, desativar/ativar e excluir. A senha
  criada ou trocada pelo admin é temporária: a pessoa troca no
  primeiro acesso (o app já exigia a troca, agora vale para todos).
- **Proteções:** não dá para desativar nem excluir a própria conta,
  nem desativar/excluir o último administrador ativo (o coletivo
  nunca fica sem admin). Quem está desativado não consegue entrar —
  a mensagem de erro é a mesma de "usuário ou senha não conferem",
  para não revelar quem existe. Senha continua com PBKDF2
  (100.000 rodadas), como na v2.

### 3. QR Code válido nas etiquetas
- **Por quê:** o código era uma matriz inventada, desenhada em
  canvas. A câmera só lia QR de verdade, então a etiqueta impressa
  não servia para ler com o celular.
- **O que faz:** biblioteca `qrcode-generator` 1.4.4 (MIT, de
  Kazuhiko Arase), **vendada** em `assets/js/qrcode-generator.js`
  (56 KB, um só arquivo, sem rede, sem `eval`, sem dependência).
  Nada de CDN: o app continua 100% offline. O QR é gerado do código
  da peça (ex.: `EA-PAL-100`), com correção de erro nível M, e
  desenhado no canvas com margem de silêncio — legível por qualquer
  leitor de QR. Se a biblioteca não carregar por algum motivo, o app
  volta para a matriz antiga só como reserva (e não quebra).
- Arquivo incluído no cache do service worker (v4) e no
  `index.html` antes do `app.js`.

### 4. Impressão de etiquetas para impressora térmica
- **Por quê:** imprimir saía no formato de página comum, com menu,
  cores e o resto da tela.
- **O que faz:** ao tocar em "Imprimir" (uma etiqueta) ou "Imprimir
  todas", o app monta uma folha só com as etiquetas pedidas:
  preto e branco, 72 mm de largura, QR grande (48 mm), nome, código,
  artesã(o), preço e onde fica a peça — sem cor de fundo, sem menu,
  sem o resto do app. Uma etiqueta por vez, sem cortar no meio.
  O CSS de impressão (`@media print`) esconde o app e mostra só
  essa folha. Imprimir fora das etiquetas continua como antes.

### 5. Lembrete de cópia de segurança
- **Por quê:** a cópia só existia em Configurações e ninguém
  lembrava de fazer — até o aparelho quebrar.
- **O que faz:** o app guarda a data da última cópia
  (`settings.lastBackupAt`). Se faz mais de 7 dias (ou se nunca foi
  feita), o Painel mostra um cartão no topo: "Faça uma cópia de
  segurança", com a data da última cópia, botão "Fazer cópia agora"
  (baixa o arquivo na hora e marca a data) e "Lembrar depois"
  (some só nesta sessão). É um cartão, não uma janela que trava a
  tela. Configurações mostra "Última cópia: ..." e "Baixar meus
  dados" também conta como cópia.

### 6. PWA / offline
- **Aviso de nova versão:** o service worker passou para o cache
  `espaco-aracati-v4`. Quando ele baixa uma versão nova, aparece um
  banner "Tem uma versão nova do app pronta" com "Atualizar agora"
  (o service worker assume e a página recarrega) e "Depois". Antes,
  a versão nova só aparecia depois de fechar e abrir o app.
- **Indicador de offline:** o selo no menu agora muda de verdade:
  com internet diz "Com internet · dados neste aparelho"; sem
  internet diz "Sem internet — funcionando offline · dados neste
  aparelho", em destaque. Antes o texto era fixo.
- **Instalar como app:** quando o navegador permite instalar, além
  de mostrar o botão "Instalar como app", o app avisa com uma
  mensagem curta. O botão continua escondido quando não há como
  instalar (ex.: iPhone, onde é pelo Compartilhar).
- Cache revisado: inclui a biblioteca de QR; a instalação continua
  tolerante (um arquivo ausente não derruba o resto).

### 7. Usabilidade e acessibilidade
- **Linguagem simples:** ajuda nova nas telas de artesãs e de
  etiquetas (explica que o QR é de verdade e que a impressão é
  térmica); textos novos sem jargão ("código da peça" em vez de
  só "SKU" onde dá).
- **Teclado:** link "Pular para o conteúdo" no topo (só aparece ao
  navegar com Tab); janelas (modais) recebem o foco ao abrir e
  fecham com Esc (exceto a troca obrigatória de senha); foco visível
  mais forte (3 px laranja).
- **Leitor de tela e estrutura:** `aria-current="page"` no item
  ativo do menu; `scope="col"` nos títulos das tabelas; avisos
  (`toast`) com `role="status"`; selo de offline com `aria-live`.
- **Contraste:** o rótulo dos grupos do menu (`#a98f78` sobre
  marrom escuro) ficou mais claro (`#cbb89f`). O resto já passava
  (texto apagado e laranja sobre creme / sobre marrom escuro).
- **Confirmações:** excluir artesã(o) ou usuário, desativar usuário
  e imprimir pedem confirmação ou explicam o bloqueio antes.

### 8. Desempenho
- Fotos com `decoding="async"` além de `loading="lazy"` (não travam
  a tela enquanto carregam). O resto já estava certo: imagens
  preguiçosas, cache do service worker, sem dependência externa.
- A biblioteca de QR (56 KB) só desenha quando a tela de etiquetas
  abre; não pesa as outras telas.

### 9. Segurança / LGPD (detalhes em `SECURITY.md`)
- Usuário desativado não entra; último admin protegido; ninguém
  exclui a própria conta.
- Excluir artesã(o) com peça ou venda é bloqueado (não deixa dado
  órfão).
- Backup validado (`sanitizeBackup`) agora também confere artesãs
  (nome obrigatório, ano com 4 números), usuários (campo `ativo`) e
  a data da última cópia (só data `AAAA-MM-DD`).
- Nenhum dado novo sensível: telefone e ano são opcionais, e a tela
  avisa para não cadastrar CPF ou endereço.

## Direção de design — o que aproveitei do MotionSites e o que refinei

Referência estudada por leitura de texto: `https://motionsites.ai/`
("MotionSites: Premium AI Website Prompts & 3D Templates"). Não
copiei marca, textos, cores nem layout deles. Aproveitei só os
**princípios**:

- **Tipografia grande e marcante:** o Painel ganhou um herói com
  rótulo pequeno em maiúsculas ("Centro de Artesanato ·
  Aracati/CE"), título bem maior (até 2,2 rem) e subtítulo com as
  ações principais logo abaixo (Vender, Cadastrar peça, Verificar
  código). A hierarquia — rótulo → título → subtítulo → ações —
  agora guia o olhar antes dos números.
- **Sensação de profundidade:** sombras em camadas (uma sombra
  curta e uma longa) nos cartões e nos números principais, em vez
  de uma sombra só. Nada de efeito 3D pesado.
- **Cartões e seções com presença:** o cartão do lembrete de cópia
  e o herói têm filete laranja à esquerda / embaixo — detalhe
  intencional, não cartão genérico.

**Reforço de animações (o filtro vale mais que a referência):**
peguei do MotionSites a tipografia e a profundidade, **não** o
exagero de movimento. O que refinei ou removi por parecer genérico:

- **Removido:** o cartão "flutuando" ao passar o mouse
  (`translateY(-2px)` + sombra maior). Era o sinal mais genérico
  de "site feito por IA". Agora o destaque ao passar o mouse é só
  a borda laranja — parado, intencional.
- **Mantido, curto:** entrada da tela (250 ms, `fadeUp`, com
  atraso pequeno entre blocos), janela com entrada suave, aviso
  com entrada/saída (250/200 ms) e botão com resposta ao toque
  (`scale(.97)` ao apertar). Tudo entre 150 e 300 ms, com easing
  natural — cada animação confirma uma ação ou guia o olhar, não
  enfeita.
- **Não incluído:** gradiente roxo/azul (não existe no app — a
  paleta continua marrom chocolate, creme e laranja queimado),
  glassmorphism, herói genérico com imagem de banco, ícones
  genéricos (continuam os SVG de traço único do app).
- Tudo continua só com CSS/JS próprio, leve e offline, e respeita
  `prefers-reduced-motion` (o app já desligava as animações para
  quem ativa "reduzir movimento" — mantido).

## O que ficou de fora (e por quê)

- **Sincronização entre aparelhos / nuvem:** fora do escopo desta
  sessão — exige servidor e autenticação de verdade. A cópia de
  segurança (JSON) continua sendo o jeito de mover dados.
- **Criptografia dos dados no aparelho:** os dados (peças, vendas)
  continuam legíveis no IndexedDB; só a senha é protegida (PBKDF2).
  Criptografar tudo exigiria senha mestra e risco de perder os dados
  se ela for esquecida — decisão para outra versão, com o usuário.
- **Autenticação em dois fatores (2FA):** sem servidor não há como
  enviar código. Mantido como limitação honesta em `SECURITY.md`.
- **Notificação de nova versão por push:** sem servidor, não há
  push. O aviso aparece quando o app abre e o service worker baixa
  a versão nova — suficiente para uso no balcão.
- **Edição de artesã(o) dentro do formulário de peça:** avaliado e
  descartado — misturar os dois formulários confundiria quem tem
  pouca familiaridade com tecnologia. Cadastrar artesã(o) fica na
  tela própria, a um toque do Painel.
- **QR com logo no meio / cores:** descartado — QR colorido ou com
  logo pode falhar na leitura na impressora térmica (preto e
  branco). O QR é preto sobre branco, simples e legível.
- **Mais animações (parallax, 3D, transições entre telas):**
  descartado de propósito — pesaria no celular simples e daria
  "cara de IA". Ver a seção de design acima.

## Migração de dados

- **Nenhuma mudança de versão do banco.** O IndexedDB continua
  `espacoAracatiDB` v1 — nenhum dado existente é perdido e não há
  migração.
- Campos novos com valor padrão quando faltam: usuário sem `active`
  conta como ativo; `settings.lastBackupAt` vazio conta como
  "nunca fez cópia" (o lembrete aparece até a primeira cópia).
- Bases existentes **não** ganham as fotos de demonstração
  retroativamente (regra da v3): só instalações novas ou "Voltar
  aos dados de exemplo" têm as 12 fotos.

## Arquivos alterados e criados

- Alterados: `index.html`, `assets/css/app.css`, `assets/js/app.js`,
  `sw.js`, `README.md`, `SECURITY.md`.
- Criados: `assets/js/qrcode-generator.js` (biblioteca MIT vendada),
  `IMPROVEMENTS.md` (este arquivo).
- Testes novos (fora do repositório, em `/tmp/shot/`):
  `test-v3p2-jsdom.js`, `test-playwright-v3p2.js`.

## Testes

- Re-rodadas as suítes da v2 e da v3 — devem continuar passando
  (ver relatório da entrega).
- Novos testes v3.1: QR válido (biblioteca carregada, QR decodificado
  pela câmera/leitor do navegador, matriz antiga só como reserva),
  artesãs (criar/editar/excluir, bloqueio com peça), usuários
  (criar/desativar/excluir, último admin, senha temporária),
  impressão térmica (folha só com etiquetas, sem cor), lembrete de
  backup (aparece com +7 dias, some ao fazer a cópia), aviso de nova
  versão e selo offline, overflow em 320/360/390/768 (claro e escuro).

## Pedidos da vitrine — v3.2 (2026-12-06)

### Por quê
A landing mostrava as peças, mas o cliente não conseguia pedir por ela:
o pedido só existia se alguém anotasse à mão. Agora o pedido feito na
vitrine chega direto no admin, com nome do cliente e quantidade.

### O que faz
- **Landing:** o botão "Quero esta peça" abre um formulário (nome
  obrigatório, telefone opcional, quantidade até o estoque). Ao enviar,
  grava o pedido no mesmo IndexedDB do admin e mostra a confirmação com
  o número do pedido. É uma reserva para retirar e pagar na loja — não
  há pagamento na landing.
- **Admin, secção Pedidos (#/pedidos):** lista com data/hora, cliente,
  peça (+SKU), artesã, quantidade, total e status; pendentes primeiro,
  filtro por status e busca por cliente ou peça; selo com o número de
  pendentes no menu.
- **Marcar entregue:** pede confirmação e registra a data/hora da
  entrega (dá para voltar para pendente).
- **Recibo automático:** botão "Recibo" em cada pedido abre o comprovante
  em formato térmico (72 mm) — loja, endereço, número do pedido, datas,
  cliente, peça, artesã, valores, "Pagamento na retirada na loja" e
  "Repasse 100% para a artesã" — pronto para imprimir.
- **Banco:** novo store `orders` no IndexedDB; versão do banco subiu de
  1 para 2. A migração só cria o store se ele ainda não existir — peças,
  artesãs, vendas e o resto continuam intactos.
- **Próximo passo (não feito):** a baixa de estoque continua manual no
  Ponto de Venda quando a peça é entregue; o pedido não baixa o estoque
  sozinho.

## Rolagem suave + liquid glass na landing — v3.3 (2026-12-06)

- **Fileira com física de iPhone:** o dedo move 1:1 sem atraso; ao
  soltar, o deslize continua com decaimento exponencial de cauda longa
  (constante de tempo 0,9 s, era 0,38 s) e para devagar. A velocidade do
  arremesso é a média das amostras dos últimos 120 ms do dedo (antes
  era um único passo), então não há tranco ao soltar nem parada seca.
- **Abrir/fechar suaves:** a linha do tempo do produto e a entrada usam
  a curva de mola estilo iOS `cubic-bezier(.22,1,.36,1)` (em JS,
  `iosOut(x) = 1-(1-x)^4`) no lugar do ease-out cúbico; os tempos do
  prompt Halden (1 s de entrada, 2,6 s de abertura) foram mantidos.
- **Liquid glass:** menu sanduíche, painel de navegação, card do
  produto, pílula Fechar e resumo usam `backdrop-filter: blur(20px)
  saturate(1.8) brightness(1.1)`, fundo em degradê translúcido claro,
  borda de 1 px em degradê (clara em cima, escura embaixo), cantos
  generosos e brilho especular interno. O botão hambúrguer virou vidro
  fosco arredondado e vira X com morph suave (0,5 s, mesma curva). A
  folha do menu abre com mola (escala 0,96 + fade + deslocamento de
  8 px em 0,45 s), nunca de repente.
- **Cache do PWA:** `espaco-aracati-v6` → `v7` (a landing mudou).

- **Correção encontrada no teste:** o loop principal só rodava durante
  abrir/fechar, então o arremesso da fileira nunca animava (a
  velocidade era calculada, mas nada a aplicava). Agora `onPointerUp`,
  `onWheel` e as setas do teclado religam o loop — o deslize de
  verdade acontece.
- **Legibilidade do card:** o card fica por cima da foto da peça
  (clara, no celular), então o preenchimento dele é escuro
  (`rgba(46,32,22,.58)` → `rgba(22,16,12,.48)`) para o texto creme
  continuar legível; blur, borda em degradê e brilho seguem de vidro.
  Menu, botão, Fechar e resumo mantêm o degradê claro do briefing.

## Galeria clara — redesenho visual da landing (só `landing.html`)
- **Palco claro:** o fundo preto virou marfim `#f6efe4 → #efe5d3` com luz
  radial suave no centro; texto em marrom-chocolate `#2e2016`, acento
  laranja-queimado `#c65a1e`, "Últimas unidades" em âmbar escuro `#9c6210`
  e "Esgotado" em terracota `#b3402a` (contraste ≥ 4,5:1 sobre claro).
- **Molduras refinadas:** cada foto ganhou moldura intencional — borda
  terracota fina, filete interno creme (`outline` a −6 px), sombra suave
  e quente (`rgba(93,64,36,…)`, nunca preta dura) e uma elipse de apoio
  sob a foto (`.piece::after`) que "assenta" a peça; nada mais flutua no nada.
- **Nicho claro:** parede em gesso quente claro com luz radial, arco em
  creme/terracota (`#efe0c8 → #d9b48f`, sombra interna marrom suave),
  banco em madeira clara, plinto em pedra quente, sombra de contato marrom.
- **Liquid glass claro:** menu, painel, pílula Fechar, resumo e card
  passaram para vidro claro com texto escuro. O card usa o vidro claro
  MAIS opaco (`rgba(250,244,235,.82) → .66`, mesmo blur/borda/brilho) para
  o texto não lavar sobre a foto no celular — **não voltou para escuro**;
  a nota antiga acima sobre o card escuro fica substituída por esta.
  Botões "Quero esta peça" e "Enviar pedido" continuam claros com texto
  escuro, agora com borda terracota sutil e sombra para se destacarem do card.
- **Só visual:** nenhuma lógica mudou — JS byte a byte idêntico
  (`FLING_TAU = 0.9`, janela de 120 ms, tempos Halden, `window.__landing`
  intacto; `node --check` OK). Testado em Chromium headless (cópia de
  teste com fontes Gloock/Inter embutidas; a produção mantém os links do
  Google Fonts): desktop 1440×900 e celular 390×844 e 360×740, zero
  erros de console, zero overflow horizontal, pedido de teste gravado
  (`__landing.lastOrder`, 2 un. de Vaso de cerâmica, R$ 280,00, pendente).
  Prints em `prints/galeria-*.png`.
