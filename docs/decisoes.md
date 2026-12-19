# Registro de decisões

Decisões de projeto tomadas durante a construção. Cada item diz o que foi decidido e por quê.
Quando uma decisão mudar, acrescente um item novo em vez de apagar o antigo.

## Fase 1 – Fundação (19/12/2026)

### Respostas da Gerência de Administração
- **Login:** não há integração gov.br solicitada. O **login local (e-mail e senha)** é o padrão.
  O provedor gov.br (OIDC + PKCE) já está implementado e liga sozinho quando `GOVBR_CLIENT_ID`
  e `GOVBR_CLIENT_SECRET` forem preenchidos.
- **Servidores:** não há lista oficial disponível. Os servidores são **cadastrados à mão** em
  *Administração › Pessoas e papéis*. A importação CSV ficou como opção, atrás da interface
  `ServidorDirectory`, para trocar por SUAP/SIAPE no futuro.
- **E-mail:** nenhum envio de e-mail por enquanto. Retorno ao solicitante será pela página de
  acompanhamento; a equipe recebe notificações no sistema e no navegador (Web Push).
- **Hospedagem:** nuvem, numa **VM gratuita (Oracle Cloud Always Free)** com Docker Compose e
  **subdomínio gratuito do DuckDNS** (ex.: `ifg-gead.duckdns.org`), HTTPS pelo Caddy/Let's Encrypt.

### Tecnologia
- **Next.js 16 (App Router, Turbopack), React 19, TypeScript estrito** (`strict` +
  `noUncheckedIndexedAccess`). Versões estáveis mais recentes em dez/2026.
- **Prisma 7.10** (última estável; a 8 ainda é RC) com driver adapter `@prisma/adapter-pg`.
  Tabelas com **prefixo por módulo** (`core_*`, `man_*`) em vez de schemas do PostgreSQL:
  mais simples para migrations e backups.
- **Auth.js v5 (next-auth beta)**, sessão JWT. As permissões **não** ficam no token: são lidas
  do banco a cada requisição, então mudar o papel de alguém vale na hora.
- **Tailwind CSS 4** com tokens em `src/ui/tokens.css`. Os componentes seguem o estilo do
  shadcn/ui, mas foram escritos no próprio projeto (o gerador do shadcn não roda sem acesso à
  internet do registro deles e os componentes precisavam dos tokens do IFG de qualquer forma).
- **Sem `middleware`/`proxy`:** a checagem de acesso fica nos layouts e nas Server Actions
  (`exigirUsuario`, `exigirPermissao`), que é a recomendação atual do Next.js.

### Autenticação e segurança
- Login local: bcrypt (custo 12), senha mínima de 10 caracteres com letras e números,
  bloqueio de 15 minutos após 5 tentativas erradas, senha provisória gerada pelo administrador
  e troca obrigatória no primeiro acesso.
- Contas locais têm nível de confiabilidade `LOCAL`, tratado como suficiente para papéis de
  equipe. Com gov.br, papéis de equipe exigem nível **prata ou ouro**; bronze basta para servidor.
- **CPF**: opcional, guardado só como HMAC-SHA256 com chave secreta (`CPF_PEPPER`) e na forma
  mascarada `***.456.789-**`. Sem a chave não dá para descobrir o CPF por força bruta.
- Primeiro administrador: `npm run criar-admin -- "Nome" email` (gera senha provisória).

### RBAC e módulos
- Permissões no formato `modulo.recurso.acao`, com curinga no fim (`manutencao.*`).
- Um papel só vale dentro do próprio módulo (gestor em Manutenções não ganha nada em Contratos),
  e o módulo precisa estar ativo. Exceção: papéis do `core`.
- Cada módulo declara em `src/modules/<id>/module.ts` nome, ícone, menu, permissões, papéis e
  cartões do painel. `scripts/gerar-registro-modulos.mjs` gera o registro antes de
  `dev`/`build`/`test`; **criar um módulo não exige mudar o core**.
- O papel “Servidor” é concedido automaticamente a todo servidor cadastrado (`padraoServidor`).

### Identidade visual
- Verde oficial `#2F9E41` tem contraste 3,45:1 com branco: usado só na faixa da marca e em áreas
  grandes. Botões e links usam `verde-700` `#1F6C2F` (6,47:1). Vermelho `#CD191E` só em urgência.
- Modo escuro (preferência do sistema ou botão) e alto contraste (preferência do sistema ou botão).
- Open Sans servida localmente (`next/font/local` com arquivos do `@fontsource/open-sans`).
- As marcas oficiais não puderam ser baixadas do site do IFG pelo ambiente de desenvolvimento;
  há arquivos provisórios em `public/marca/` e instruções em `public/marca/LEIAME.md`.
