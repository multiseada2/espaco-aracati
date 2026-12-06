# Espaço Aracati — Gestão do Centro de Artesanato de Aracati/CE

Clone moderno do painel de gestão do Espaço Aracati (Centro de Artesanato de
Aracati/CE), reconstruído como app estático e totalmente offline.

> **Atenção:** este é um clone feito a partir do mapeamento público do site
> original. Os dados que vêm com ele são de **demonstração** e ficam só no
> aparelho de quem usa. Não há servidor, conta em nuvem ou envio de dados.

## O que o app faz (10 páginas)

| Grupo | Páginas |
|---|---|
| Visão geral | Painel Geral — KPIs, estoque por artesã(o), categorias, curva ABC, alertas |
| Balcão | Verificar QR Code / SKU · Vendas e Repasses do Dia · Ponto de Venda (PDV) |
| Estoque | Catálogo e Estoque (CRUD de peças, filtros, alertas de ruptura, exportar CSV) · Central de Etiquetas (QR Code, imprimir, marcar impressa/colada) |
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
exportação CSV e backup/restore JSON.

## Login (local e offline)

Diferente do original — que abria sem login e registrava vendas como
“usuário não autenticado” — este clone exige login:

- Senhas guardadas **só como hash SHA-256 com salt** (WebCrypto), nunca em
  claro. Sessão em `sessionStorage`. Bloqueio por 5 minutos após 5 tentativas
  erradas. Troca de senha em Configurações.
- Papéis: **admin** (tudo, inclusive excluir peças) e **operador** (vender,
  cadastrar e editar, sem excluir).
- Contas de demonstração (troque as senhas no primeiro acesso):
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
| `users` | `username` | `username`, `role` (`admin`/`operador`), `salt`, `hash` (SHA-256), `mustChange` | — |
| `cycles` | `id` | `id`, `start`, `end`, `slots`, `status` (`ativo`/`encerrado`), `allocations` (`[{artisanId, skus}]`) | — |
| `popsChecklists` | `date` (AAAA-MM-DD) | `date`, `done` (`{popId:índice: true}`) | — |
| `settings` | `key` (`main`) | `key`, `value` (`{spaceName, city, address}`) | — |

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
  formatos JPG/PNG/WebP).
- Service worker com cache-first, só para arquivos da própria origem.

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
`main`, vazio). Para publicar esta v1:

```bash
cd espaco-aracati
git init -b main
git add .
git commit -m "v1: clone Espaço Aracati — PWA offline"
git remote add origin https://github.com/multiseada2/espaco-aracati.git
git push -u origin main
```

Depois, no GitHub: **Settings → Pages → Build and deployment → Deploy from
a branch → branch `main`, pasta `/ (root)` → Save**. O site fica em
`https://multiseada2.github.io/espaco-aracati/`.

## Celular e usabilidade

O app foi feito para quem usa o celular no balcão e para quem tem pouca
familiaridade com tecnologia:

- **Responsivo:** no celular o menu vira um **menu de baixo** com as ações
  principais sempre à vista (Início, Vender, Verificar, Estoque, Menu) e o
  menu lateral vira gaveta (☰). Não há rolagem para o lado.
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
- **APK/EXE (passo seguinte, v2):** empacotar o mesmo código com Capacitor
  (Android) ou Tauri/Electron (Windows) — nenhum código precisa mudar.

## Estrutura
index.html                  Shell do app (login + layout + PWA)
manifest.webmanifest        Manifesto PWA
sw.js                       Service worker (cache-first offline)
.nojekyll                   GitHub Pages: não processar com Jekyll
assets/
  css/app.css               Estilos (identidade: marrom, creme, laranja)
  js/app.js                 Toda a lógica (SPA, dados, PDV, login, LGPD)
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

## Limitações conhecidas da v1 (para a v2)

- O código das etiquetas é uma matriz determinística estilo QR desenhada em
  canvas, não um QR Code válido de mercado — trocar por biblioteca QR
  (ex.: `qrcode` embutida localmente) na v2.
- Sem sincronização entre aparelhos: cada aparelho tem seus próprios dados.
  A cópia de segurança (JSON) é o caminho atual para mover dados.
- Sem cadastro de novas artesãs/usuários pela interface (só via dados).
- Sem impressão de etiqueta em formato térmico dedicado (usa impressão do
  navegador).
