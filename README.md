# Espaço Aracati — Gestão do Centro de Artesanato de Aracati/CE

Clone moderno do painel de gestão do Espaço Aracati (Centro de Artesanato de
Aracati/CE), reconstruído como app estático e totalmente offline.

> **Atenção:** este é um clone feito a partir do mapeamento público do site
> original. Os dados que vêm com ele são de **demonstração** e ficam só no
> aparelho de quem usa. Não há servidor, conta em nuvem ou envio de dados.

## O que mudou na v3.1.1 — Revisão e acabamento (2026-12-06)

- **PWA e offline:** corrigido o fluxo de atualização do service worker (`sw.js` v5) para exibir o banner "Tem uma versão nova do app pronta" sem recarregar no meio do atendimento; indicador offline agora aparece também na barra superior no celular.
- **Design artesanal e modo escuro acessível:** direção *Ateliê Editorial Aracati* com tipografia serifada de alto contraste, algarismos tabulares, herói do painel com selo de 100% repasse, faixa tecida com trama sutil, animações de estúdio (150–260 ms) e contraste WCAG AA (≥ 4,5:1) corrigido no modo escuro.
- **Acessibilidade (WCAG 2.2 AA):** focus trap e restauração de foco em modais, gaveta mobile com fundo clicável e tecla `Esc`, um único `<h1>` por página, estados ARIA completos e erros de formulário ligados aos campos.
- **Usabilidade no balcão:** busca e filtro por técnica em Artesãs, botões `−`/`+` (44 px) e barra rápida do carrinho no PDV, botão "Mostrar/Ocultar" nos campos de senha, QR Code centralizado com impressão das etiquetas filtradas, e exportação CSV também em Repasses.
- **Segurança e backup:** validação mais rígida de fotos (bloqueia SVG em backups), sanitização completa de `popDone` e deduplicação no restore com prévia antes de confirmar, comparação de hash em tempo constante e checagem de sessão de 12 h ao voltar para a aba.

## O que mudou na v3.1 — Parte 2 (2026-12-06)

- **Artesãs e artesãos:** tela própria (`#/artesaos`) para cadastrar, editar e excluir quem faz as peças. Excluir é só para admin e só quando a pessoa não tem peça nem venda.
- **Gestão de usuários (só admin):** em Configurações — criar usuário com senha temporária, trocar a senha de alguém, desativar/ativar e excluir, com proteção ao último administrador e à própria conta. Quem está desativado não entra.
- **QR Code válido nas etiquetas:** biblioteca `qrcode-generator` (MIT) vendada em `assets/js/qrcode-generator.js` — nada externo, funciona offline. O quadradinho da etiqueta agora é lido por qualquer leitor de QR.
- **Impressão térmica:** imprimir etiqueta gera uma folha só com as etiquetas, em preto e branco, 72 mm de largura, QR grande — sem menu nem cor.
- **Lembrete de cópia de segurança:** se faz mais de 7 dias (ou nunca foi feita), o Painel mostra um cartão com "Fazer cópia agora".
- **PWA:** aviso de nova versão (banner "Tem uma versão nova do app pronta"), selo de offline que muda de verdade, aviso ao poder instalar o app. Service worker v4.
- **Design:** herói do Painel com tipografia maior e hierarquia forte, sombras em camadas, animações curtas com propósito (150–300 ms); removido o cartão "flutuando" ao passar o mouse. Detalhes em `IMPROVEMENTS.md`.
- **Acessibilidade:** "Pular para o conteúdo", foco nas janelas, fechar com Esc, `aria-current` no menu, contraste do menu melhorado.

## O que mudou na v3 (2026-12-06)

- **Fotos nas peças:** a foto aparece no catálogo, no PDV (lista e carrinho),
  na verificação por código, nos alertas de ruptura, nas etiquetas e no mapa
  da loja. Peça sem foto (ou com foto que não carrega) mostra um marcador
  simples em SVG, sem quebrar a tela.
- **Cadastro e edição com foto:** no passo 3 do formulário aparece a
  miniatura da foto atual, com botões claros — "Adicionar foto", "Trocar
  foto" e "Remover foto" (com confirmação). A foto enviada é conferida
  (só JPG/PNG/WebP, até 5 MB) e comprimida no navegador (no máximo 800 px
  no lado maior, JPEG qualidade 0,8) antes de ir para o banco de dados.
- **Fotos de demonstração:** as 12 peças de exemplo apontam para
  `assets/img/*.jpg` (uma foto por peça).
- **Offline (service worker v3):** o cache passou a se chamar
  `espaco-aracati-v3` e inclui as 12 fotos; a instalação é tolerante — uma
  foto ausente não derruba o cache inteiro.
- **Backup:** a validação aceita foto como `data:image/...` ou como caminho
  `assets/img/*.jpg|png|webp` (detalhes em `SECURITY.md`).

## O que mudou na v2 (2026-12-06)

- **Modo escuro:** botão de sol/lua no topo (e no login) e opção em
  Configurações (Automático / Claro / Escuro). Na primeira visita segue o
  aparelho; a escolha fica salva nas configurações.
- **Animações contidas:** transição suave ao trocar de tela, botões e cartões
  com resposta ao toque, toasts animados, janela com entrada suave. Tudo
  desliga sozinho para quem ativa "reduzir movimento" no aparelho.
- **Ícones SVG em todo o app:** um só estilo de traço no menu, nas ações, no
  menu de baixo e nos números principais — sem emoji.
- **Visual mais artesanal, menos genérico:** papel creme com textura sutil,
  títulos serifados com traço laranja, cartões com filete laranja, logo com
  borda dupla (costura) e caixa de ajuda com trama — marrom chocolate, creme
  e laranja queimado, como a faixa trançada do original.
- **Segurança (auditoria completa em `SECURITY.md`):** senha com PBKDF2
  (100.000 rodadas, migração automática do SHA-256 da v1), troca obrigatória
  da senha de exemplo, sessão com expiração de 12 horas, backup validado e
  limpo antes de restaurar, planilha sem injeção de fórmula e foto com tipo
  conferido.
- **Celular:** tipografia fluida, pontos de ajuste em 320 / 360 / 390 / 480 /
  768 px, zero rolagem para o lado em todas as telas (testado), botões e
  campos com no mínimo 44 px, respeito à área segura do aparelho.

## O que o app faz (10 páginas)

| Grupo | Páginas |
|---|---|
| Visão geral | Painel Geral — KPIs, estoque por artesã(o), categorias, curva ABC, alertas |
| Balcão | Verificar QR Code / SKU · Vendas e Repasses do Dia · Ponto de Venda (PDV) |
| Estoque | Catálogo e Estoque (CRUD de peças, filtros, alertas de ruptura, exportar CSV) · Artesãs e artesãos (CRUD) · Central de Etiquetas (QR Code válido, imprimir em térmica, marcar impressa/colada) |
| Vitrine | Mapa da Loja · Rodízio da Vitrine (imparcial, ciclo de 7 dias, histórico imutável) |
| Financeiro | Repasses por Artesão (100% para as artesãs, sem comissão) |
| Qualidade | POPs e Qualidade (checklist diário, progresso, histórico) |
| Sistema | Configurações (senha, backup/restore JSON) · Privacidade e LGPD |

Funcionalidades locais: cadastro/edição/duplicação/exclusão de peças, busca e
filtros, PDV com carrinho, desconto e 4 formas de pagamento (Dinheiro, Pix,
Cartão, Outro), verificação por SKU (entrada manual, colar, câmera com
`BarcodeDetector` quando disponível), etiquetas com código estilo QR gerado em
canvas, mapa da loja, rodízio imparcial (quem menos participou vai primeiro),
repasses, POPs, persistência em **IndexedDB** (banco `espacoAracatiDB`),
exportação CSV e backup/restore JSON, cadastro de artesãs e gestão de usuários (só admin).

## Login (local e offline)

Diferente do original — que abria sem login e registrava vendas como
“usuário não autenticado” — este clone exige login:

- Senhas guardadas **só como código irreversível (PBKDF2, 100.000 rodadas,
  SHA-256, salt único por usuário)**, nunca em claro. Sessão em
  `sessionStorage` com **expiração de 12 horas**. Bloqueio por 5 minutos
  após 5 tentativas erradas. Troca de senha em Configurações.
- **Troca obrigatória da senha de exemplo:** ao entrar com `admin123` ou
  `operador123`, o app só libera o uso depois de criar uma senha própria
  (mínimo 8 caracteres). Senhas da v1 (SHA-256 simples) são aceitas uma vez
  e migradas sozinhas para PBKDF2 no login.
- Papéis: **admin** (tudo, inclusive excluir peças) e **operador** (vender,
  cadastrar e editar, sem excluir).
- Contas de demonstração (**troque a senha no primeiro acesso** — o app
  exige a troca):
  - `admin` / `admin123`
  - `operador` / `operador123`

> Login 100% offline protege o acesso **neste aparelho**. Ele não substitui
> autenticação de servidor caso um dia haja sincronização em nuvem.

## LGPD (Lei nº 13.709/2018)

- Dados só no aparelho, sem rastreadores, sem publicidade, sem envio a
  servidores. Coletamos só o necessário (artesãs, peças, vendas, repasses).
- Banner de consentimento no primeiro acesso, página **Privacidade e LGPD**
  com a política completa, botões **Exportar meus dados** e
  **Apagar todos os meus dados**.

## Banco de dados (IndexedDB — `espacoAracatiDB`, versão 1)

Banco principal do app. Todas as leituras e escritas de peças, vendas,
repasses, etiquetas, rodízio e POPs passam por ele; nada fica só em memória.
O `localStorage` fica só como fallback: na primeira abertura, se o IndexedDB
estiver vazio e existir o formato antigo (`ea_db_v1`), os dados são migrados
automaticamente e a chave antiga é removida. Se o IndexedDB estiver
indisponível, o app volta a usar o `localStorage`.

| Store | Chave | Campos | Índices |
|---|---|---|---|
| `pieces` | `id` | `id`, `sku`, `name`, `artisanId`, `category`, `technique`, `nature`, `price`, `qty`, `minQty`, `location`, `abc`, `labelStatus`, `description`, `photo`, `createdAt`, `sold` | `sku` (único), `artisanId`, `category`, `location`, `status` (`labelStatus`) |
| `artisans` | `id` | `id`, `name`, `craft`, `phone`, `since` | — |
| `sales` | `id` | `id`, `date`, `time`, `operator`, `payment`, `discount`, `total` | `date`, `operator`, `payment` |
| `saleItems` | `id` (`saleId:índice`) | `id`, `saleId`, `sku`, `name`, `artisanId`, `price`, `qty` | `saleId`, `sku`, `artisanId` |
| `users` | `username` | `username`, `role` (`admin`/`operador`), `salt`, `hash` (PBKDF2, 100.000 rodadas), `hashAlgo` (`pbkdf2`), `mustChange` | — |
| `cycles` | `id` | `id`, `start`, `end`, `slots`, `status` (`ativo`/`encerrado`), `allocations` (`[{artisanId, skus}]`) | — |
| `popsChecklists` | `date` (AAAA-MM-DD) | `date`, `done` (`{popId:índice: true}`) | — |
| `settings` | `key` (`main`) | `key`, `value` (`{spaceName, city, address, theme}` — `theme`: `auto`/`claro`/`escuro`) | — |

As vendas são normalizadas: `sales` guarda o cabeçalho e `saleItems` os itens;
na leitura, os itens são reunidos à venda pelo `saleId`. Os repasses são
calculados a partir de `sales` + `saleItems` (100% para as artesãs).

**Backup e restauração:** Configurações → Baixar backup (JSON) exporta o
banco inteiro (`{app, version, exportedAt, data}`); Restaurar backup importa
o arquivo e grava tudo de volta no IndexedDB. Catálogo e Estoque → Exportar
CSV exporta as peças. Privacidade e LGPD → Exportar meus dados / Apagar
todos os meus dados (apaga o IndexedDB e o `localStorage`).

## Segurança

- Sem dependências externas em runtime (zero CDN): todo CSS/JS é local.
- `Content-Security-Policy` restritiva no `index.html`.
- Escape de HTML em todos os dados digitados pelo usuário antes de exibir.
- Validação de entradas (preços, quantidades, tamanho e tipo de foto ≤ 5 MB,
  formatos JPG/PNG/WebP) e do arquivo de backup antes de restaurar.
- Planilha (CSV) sem injeção de fórmula.
- Service worker com cache-first, só para arquivos da própria origem.
- Auditoria completa, correções e limitações honestas em
  [`SECURITY.md`](SECURITY.md) — leia antes de confiar.

## Como rodar localmente

```bash
# na pasta do projeto
python3 -m http.server 8000
# abrir http://localhost:8000
```

Ou qualquer servidor estático. Abrir o `index.html` direto pelo arquivo também
funciona para navegar, mas o service worker (PWA/offline) exige HTTP(S).

## Como publicar no GitHub Pages

O repositório já existe: **multiseada2/espaco-aracati** (público, branch
`main`). O site está no ar em
`https://multiseada2.github.io/espaco-aracati/` (v1 publicada; a v2 aguarda
o próximo push). Para publicar esta v2:

```bash
cd espaco-aracati
git init -b main
git add .
git commit -m "v2: modo escuro, animações, ícones e segurança (PBKDF2)"
git remote add origin https://github.com/multiseada2/espaco-aracati.git
git push -u origin main
```

Depois, no GitHub: **Settings → Pages → Build and deployment → Deploy from
a branch → branch `main`, pasta `/ (root)` → Save**. O site fica em
`https://multiseada2.github.io/espaco-aracati/`.

## Celular e usabilidade

O app foi feito para quem usa o celular no balcão e para quem tem pouca
familiaridade com tecnologia:

- **Responsivo:** pontos de ajuste em 320, 360, 390, 480 e 768 px; no celular
  o menu vira um **menu de baixo** com as ações principais sempre à vista
  (Início, Vender, Verificar, Estoque, Menu) e o menu lateral vira gaveta
  (☰). Não há rolagem para o lado em nenhuma tela (testado em 320/360/390/768).
- **Tabelas viram cartões** no celular: cada linha mostra o nome do campo
  antes do valor. Os números principais empilham em uma coluna.
- **Toque:** botões e campos com no mínimo 44 px de altura, textos com 16 px
  (o celular não dá zoom sozinho ao tocar nos campos).
- **Linguagem simples:** botões dizem o que fazem (“Cadastrar peça”,
  “Vender”, “Ver etiquetas”), sem jargão no dia a dia. Termos técnicos
  ficam só em “Detalhes técnicos”.
- **Fluxos guiados:** o cadastro é em 3 passos (1. A peça, 2. Preço e
  quantidade, 3. Etiqueta e foto) e a venda em 3 passos (escolher, conferir
  o carrinho, pagar e finalizar). Cada tela tem um quadro “O que fazer aqui”.
- **Erros em linguagem simples:** dizem o que fazer (“Escreva o nome da
  peça para continuar”, “Não tem essa quantidade no estoque. Só tem 4.”).
- **Câmera do celular:** “Ler com a câmera” usa a câmera traseira para ler
  o código da etiqueta; se não funcionar, dá para digitar o código.

## Como instalar como app

- **Android (Chrome):** abra o site publicado e toque em “Instalar app” (ou
  no menu ⋮ → “Instalar app” / “Adicionar à tela inicial”). Funciona offline
  depois da primeira visita.
- **iPhone (Safari):** toque em Compartilhar → “Adicionar à Tela de Início”.
- **PC:** use “Instalar app” na barra de endereços do navegador.
- **APK/EXE (passo seguinte):** empacotar o mesmo código com Capacitor
  (Android) ou Tauri/Electron (Windows) — nenhum código precisa mudar.

## Estrutura
index.html                  Shell do app (login + layout + PWA)
manifest.webmanifest        Manifesto PWA
sw.js                       Service worker (cache-first offline)
SECURITY.md                 Auditoria de segurança (v3.1)
IMPROVEMENTS.md             Melhorias da v3.1 e direção de design
.nojekyll                   GitHub Pages: não processar com Jekyll
assets/
  css/app.css               Estilos (identidade: marrom, creme, laranja; claro/escuro)
  js/app.js                 Toda a lógica (SPA, dados, PDV, login, LGPD)
  js/qrcode-generator.js    QR Code válido (biblioteca MIT vendada, offline)
  icons/icon.svg            Ícone EA (SVG)
  icons/icon-192.svg        Ícone 192 (SVG)
  icons/icon-512.svg        Ícone 512 (SVG)
  icons/icon-192.png        Ícone 192 (PNG, instalação no celular)
  icons/icon-512.png        Ícone 512 (PNG, instalação no celular)
```

## Dados de demonstração

6 artesãs, 12 peças (SKUs EA-PAL-100, EA-REN-200, EA-CER-300, EA-COU-400…),
valor em estoque R$ 32.480,00 e 3 vendas em dezembro/2026 totalizando
R$ 1.240,00. Para começar do zero: Configurações → Voltar aos dados de
exemplo, ou apague tudo em Privacidade e LGPD.

## Limitações conhecidas (v2)

- Sem sincronização entre aparelhos: cada aparelho tem seus próprios dados.
  A cópia de segurança (JSON) é o caminho atual para mover dados.
- Login local protege só o aparelho — ver `SECURITY.md` (limitações honestas).
