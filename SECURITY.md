# Segurança — Espaço Aracati (v2)

Documento de auditoria do clone do Espaço Aracati. Linguagem simples primeiro,
detalhes técnicos depois. Última revisão: v2.0.0 (2026-12-06).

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
| Foto da peça | Revisão do formulário | **Corrigido.** Tipo do arquivo conferido (só JPG/PNG/WebP), além do tamanho (5 MB) |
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
   `data:image/`, datas no formato certo). Arquivo inválido é recusado inteiro.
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
8. **Código da etiqueta não é QR válido de mercado.** Continua sendo uma
   matriz determinística desenhada em canvas (limitação já conhecida da v1).
   O app lê o código digitado ou colado; a leitura pela câmera só funciona
   para QR de verdade.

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
