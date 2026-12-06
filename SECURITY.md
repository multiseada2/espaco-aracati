# Segurança — Espaço Aracati (v3.1.1)

Documento de auditoria do clone do Espaço Aracati. Linguagem simples primeiro,
detalhes técnicos depois. Última revisão: v3.1.1 (2026-12-06).

## Reforços da revisão v3.1.1 (2026-12-06)

- **Foto da peça mais rígida:** `photoSrc` e `cleanPhoto` agora aceitam só `data:image/(jpeg|jpg|png|webp);base64,...` ou caminhos `assets/img/*.jpg|png|webp` — bloqueia `data:image/svg+xml` em backups restaurados. Imagens corrompidas são recusadas na hora do envio em vez de salvar dado quebrado.
- **Validação de backup endurecida (`sanitizeBackup`):** `popDone` agora é sanitizado chave por chave (apenas `pop-*:índice` com valor booleano, bloqueando chaves arbitrárias / prototype pollution); peças, artesãs e usuários são deduplicados por `id`/`sku`/`username` (evita erro de índice único no IndexedDB); o restore exige ao menos um admin ativo para não trancar a equipe para fora; limite de 20 MB no arquivo e prévia com contagem antes de confirmar.
- **CSV sem injeção de fórmula (reforçado):** além de `=`, `+`, `-`, `@` (com ou sem espaço antes), também neutraliza `\t` e `\r` iniciais e trata `\r` corretamente no escape de aspas. Exportação segura adicionada também em Repasses do Dia e Repasses por Artesão.
- **Autenticação e sessão endurecidas:** comparação de hash em tempo constante (`timingSafeEqual`), bloqueio de contorno de troca obrigatória (`mustChange`) ao navegar por hash, verificação de expiração da sessão (12 h) ao retornar para a aba (`visibilitychange`) e guarda `isAdmin()` em todos os manipuladores de gestão de usuários.
- **Service Worker seguro para o balcão (v5):** removido `skipWaiting()` automático no `install` — a versão nova agora aguarda o clique em "Atualizar agora" (evita recarregar o app no meio de uma venda).

## O que mudou na v3 (2026-12-06)

- **Fotos nas peças.** A foto aparece no catálogo, no PDV, na verificação por
  código, nos alertas, nas etiquetas e no mapa da loja. Se a foto não carregar
  (arquivo ausente, por exemplo), aparece um marcador "sem foto" — a tela não
  quebra.
- **Foto enviada é comprimida no navegador** (no máximo 800 px no lado maior,
  JPEG qualidade 0,8) antes de ir para o banco de dados, para não pesar o
  aparelho. Tipo conferido antes de ler (só JPG/PNG/WebP) e tamanho conferido
  antes de ler (até 5 MB).
- **Backup aceita foto de demonstração.** Além de `data:image/...`, o campo
  `photo` agora aceita o caminho relativo de uma foto que já vem com o app
  (`assets/img/*.jpg|png|webp`). Qualquer outro endereço (por exemplo,
  `javascript:...`) continua sendo descartado e vira vazio.
- **Service worker tolerante (v3).** O cache passou a se chamar
  `espaco-aracati-v3` e inclui as 12 fotos de demonstração. Cada arquivo é
  guardado por conta própria: se uma foto ainda não existir, só ela fica de
  fora — o resto do cache e o offline continuam funcionando.

## O que mudou na v3.1 (2026-12-06)

- **QR válido, sem risco novo.** A biblioteca `qrcode-generator`
  1.4.4 (MIT) foi vendada em `assets/js/qrcode-generator.js` e
  conferida: um só arquivo, sem `fetch`, sem `eval`, sem rede, sem
  dependência. O QR é desenhado no canvas a partir do código da
  peça; nada digitado pelo usuário vira código. Se a biblioteca não
  carregar, o app volta para a matriz antiga (só visual).
- **Usuário desativado não entra.** O login recusa usuário com
  `active: false` com a mesma mensagem genérica de sempre (não
  revela se o usuário existe ou está desativado). A sessão de um
  usuário desativado depois do login também é encerrada.
- **Último admin protegido.** Não dá para desativar nem excluir o
  último administrador ativo, nem desativar/excluir a própria conta
  — o coletivo nunca fica sem admin e ninguém se tranca para fora.
- **Senha temporária.** Senha criada ou trocada pelo admin marca
  `mustChange: true`: a pessoa troca no primeiro acesso, com PBKDF2
  (100.000 rodadas) como as outras senhas.
- **Excluir artesã(o) com peça ou venda é bloqueado.** Não deixa
  peça nem item de venda sem dono (dado órfão).
- **Backup validado também para os dados novos.** `sanitizeBackup`
  agora confere artesãs (nome obrigatório, ano com 4 números),
  usuários (campo `ativo`, só `admin`/`operador`) e a data da última
  cópia (só `AAAA-MM-DD`). O nome de usuário novo só aceita letras,
  números, ponto, traço e `_`, de 3 a 60 caracteres.
- **Impressão térmica não vaza dados.** A folha de impressão é
  montada só com os dados das etiquetas pedidas, no próprio
  aparelho, e é limpa depois de imprimir.
- **Lembrete de backup não envia nada.** A data da última cópia
  fica só em `settings.lastBackupAt`, neste aparelho.

## Em uma frase

O app roda **só no aparelho de quem usa**, sem servidor e sem enviar dados
para lugar nenhum. A senha fica guardada como um código irreversível
(PBKDF2), a sessão expira em 12 horas, e tudo que o usuário digita é
tratado como texto — nunca como código.

## O que foi verificado na v2 (e o resultado)

| Item | Como foi verificado | Resultado |
|---|---|---|
| Requisições externas / rastreadores | Busca por `fetch`, `XMLHttpRequest`, URLs `http(s)` e CDN no código; teste de rede no navegador | **Nenhuma.** Zero CDN, zero fonte externa, zero analytics. Só câmera e área de transferência, quando o usuário pede |
| Injeção de código (XSS) | Revisão de todos os `innerHTML` do app (30 ocorrências) | **OK.** Todo dado digitado passa por `esc()` antes de virar HTML; `toast()` usa `textContent`. Nenhum dado sem escape foi encontrado |
| Senha guardada | Revisão de `hashPassword` / `verifyPassword` | **Corrigido (ver abaixo).** Era SHA-256 simples; agora é PBKDF2 |
| Senha de exemplo pública | Fluxo de login | **Corrigido.** A troca passou a ser obrigatória |
| Sessão sem fim | Revisão de `currentUser()` | **Corrigido.** Expira em 12 horas |
| Tentativas de senha | Teste real: 5 senhas erradas | **OK.** Bloqueio de 5 minutos após 5 tentativas; mensagem genérica (não revela se o usuário existe) |
| Restauração de backup | Teste com arquivo malformado e malicioso | **Corrigido.** Validação e limpeza de todos os campos |
| Planilha (CSV) | Teste de exportação com valores `=`, `+`, `@` | **Corrigido.** Células que começam com esses caracteres ganham `'` na frente |
| Foto da peça | Revisão do formulário | **OK (v3).** Tipo do arquivo conferido (só JPG/PNG/WebP) antes de ler, tamanho (5 MB) conferido antes de ler, foto comprimida no navegador (800 px, JPEG 0,8). O endereço da foto passa por `esc()` antes de virar HTML; foto que não carrega vira o marcador "sem foto" |
| Entradas (preço, quantidade, textos) | Revisão dos formulários | **OK.** Valores limitados (`clampNum`), tamanhos máximos nos campos, SKU com no máximo 30 caracteres |
| Service worker / offline | Teste no navegador com o service worker registrado | **OK.** `sw.js` continua registrando pelo arquivo externo (a CSP não bloqueia, como acontecia na v1) |
| LGPD | Revisão do banner, da página de privacidade e dos botões de exportar/apagar | **OK.** Consentimento, exportação e apagar tudo funcionam; dados só no aparelho |
| Clique disfarçado (clickjacking) | CSP | **Parcial (ver limitações).** `frame-ancestors` só vale por cabeçalho HTTP, não por `<meta>` — e o GitHub Pages não deixa configurar cabeçalho |

## O que foi corrigido na v2

1. **Senha com PBKDF2 (era SHA-256 simples).** SHA-256 sozinho é rápido
   demais: um computador testa bilhões de senhas por segundo. Agora a senha
   passa por PBKDF2 com SHA-256, **100.000 rodadas** e salt único de 16 bytes
   por usuário (WebCrypto). Senhas da v1 continuam funcionando uma vez e são
   migradas sozinhas para o novo formato no login — testado.
2. **Troca obrigatória da senha de exemplo.** Antes aparecia só um aviso.
   Agora, ao entrar com `admin123` ou `operador123`, abre uma janela que só
   libera o app depois da troca (ou de sair). A nova senha precisa ter no
   mínimo 8 caracteres e ser diferente da atual.
3. **Sessão expira em 12 horas.** Antes a sessão durava até fechar o
   navegador. Agora, passada 12 horas, o app pede login de novo. A sessão
   continua em `sessionStorage` (só nesta aba).
4. **Restauração de backup validada (`sanitizeBackup`).** Antes o arquivo
   JSON era aceito quase como estava. Agora só entram campos conhecidos, com
   o tipo certo e dentro dos limites (preço até R$ 1.000.000, quantidade até
   100.000, textos cortados, papéis só `admin`/`operador`, fotos só
   `data:image/` ou caminho `assets/img/*.jpg|png|webp`, datas no formato
   certo). Arquivo inválido é recusado inteiro.
5. **CSV sem injeção de fórmula.** Valores que começam com `=`, `+`, `-` ou
   `@` (mesmo com espaço antes) ganham um `'` na frente, para não virarem
   fórmula ao abrir no Excel ou no Planilhas Google.
6. **Foto com tipo conferido.** Além do tamanho (5 MB), o tipo precisa ser
   JPG, PNG ou WebP.
7. **Aviso sobre o backup.** O arquivo de backup inclui as senhas protegidas
   (os códigos, não as senhas). O app avisa para guardar o arquivo em lugar
   seguro e não mandar para ninguém.

## O que já estava certo na v1 (mantido)

- **CSP restritiva** (`default-src 'self'`, sem scripts/estilos inline,
  `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`). O service
  worker é registrado a partir do arquivo `app.js`, não de código inline —
  foi assim que a v1 resolveu o bloqueio da CSP.
- **Sem dependências externas em runtime.** Todo CSS e JS é local.
- **Escape de HTML** em todos os dados do usuário (`esc()`).
- **Bloqueio após 5 tentativas** (5 minutos) e **mínimo de 8 caracteres**.
- **Papéis**: operador não exclui peças; só admin.
- **LGPD**: dados só no aparelho, consentimento, exportar e apagar tudo.

## Limitações honestas (leia antes de confiar)

1. **Login local não é autenticação de servidor.** A senha protege o acesso
   **neste aparelho**. Quem tiver acesso físico ao aparelho e ao navegador
   pode abrir o banco de dados do navegador (IndexedDB) e ler os dados.
   Se um dia houver sincronização em nuvem, será preciso autenticação de
   servidor de verdade — este login não serve para isso.
2. **Dados sem criptografia em repouso.** Peças, vendas e repasses ficam
   legíveis no IndexedDB. A senha é protegida (PBKDF2), mas o resto não é
   criptografado. Não cadastre CPF, endereço ou dado sensível — o app nem
   pede isso.
3. **PBKDF2 no navegador, não Argon2/bcrypt.** PBKDF2 com 100.000 rodadas é
   o padrão recomendado quando só há WebCrypto disponível (sem servidor).
   É bem melhor que SHA-256 simples, mas Argon2 seria mais forte — e não
   existe no navegador sem biblioteca externa, que o projeto evita.
4. **Backup contém os códigos das senhas.** Quem tiver o arquivo de backup
   pode tentar adivinhar senhas fracas offline (o PBKDF2 atrasa, mas não
   impede). Guarde o arquivo em lugar seguro.
5. **Sem autenticação em dois fatores (2FA).** Não há segundo fator, porque
   não há servidor nem envio de código.
6. **Bloqueio por tentativas é local.** Ele impede tentativa na tela de
   login deste aparelho, mas não protege o arquivo de backup nem o banco de
   dados direto.
7. **`frame-ancestors` não funciona por `<meta>`.** A proteção contra o site
   ser embutido em outro site (`iframe`) só vale por cabeçalho HTTP. O
   GitHub Pages não permite configurar cabeçalhos, então esta proteção não
   está ativa na publicação atual. Em servidor próprio, configure o
   cabeçalho `Content-Security-Policy: frame-ancestors 'none'`.
8. **Código da etiqueta — resolvido na v3.1.** Agora é QR válido de
   mercado (biblioteca `qrcode-generator` vendada, offline). A
   matriz antiga só existe como reserva se a biblioteca não carregar.

## Como verificar (testes)

- **Login e senha:** testes automatizados em `test-playwright.js` e
  `test-jsdom.js` (fora do repositório): login com senha de exemplo abre a
  troca obrigatória; senha antiga é rejeitada após a troca; 5 tentativas
  erradas bloqueiam por 5 minutos; hash legado (SHA-256) é migrado para
  PBKDF2 no primeiro login.
- **Na mão:** abra o app, tente entrar com senha errada 5 vezes e veja o
  bloqueio; entre com `admin` / `admin123` e confirme que a troca é exigida;
  exporte o CSV com uma peça chamada `=2+2` e abra no Excel — a célula
  mostra o texto, não o resultado da fórmula.

## Se achar um problema

Avise a administração do Espaço Aracati e não divulgue o problema em
público até ele ser corrigido. Não há programa de recompensa — é um projeto
comunitário.
