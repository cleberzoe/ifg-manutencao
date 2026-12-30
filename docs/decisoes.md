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

## Fase 2 – Aviso público por QR code

- **Sem login para avisar.** Cada local tem um QR code que abre `/r/<CÓDIGO>`; a rota conta a
  leitura e redireciona para `/avisar?l=<CÓDIGO>` com o local já escolhido. Há também uma placa
  genérica, sem local, para áreas abertas.
- **Menos de 60 segundos:** o formulário pede só o tipo do problema (botões grandes com ícone),
  uma descrição curta *ou* uma foto, e “é urgente?”. Nome e contato são opcionais e nunca
  aparecem na página pública. Medido: 4,4 s com foto num Pixel 7 emulado.
- **Fotos:** reduzidas no próprio celular antes do envio; no servidor o `sharp` corrige a
  rotação, limita a 1600 px e **remove os metadados EXIF** (localização do aparelho).
- **Antiabuso sem atrapalhar:** campo-isca invisível (`site`), limite por hora com o IP guardado só
  como hash diário (a partir de 3 envios pede uma conta simples assinada com HMAC; a partir de 10
  bloqueia por uma hora). Sem reCAPTCHA, para não depender do Google nem coletar dados.
- **Sem conexão:** o aviso fica numa fila no IndexedDB e é enviado quando a página é aberta de
  novo; o `idEnvio` gerado no aparelho impede que o mesmo aviso entre duas vezes.
- **Avisos parecidos:** se já existe um chamado aberto do mesmo tipo no mesmo local, a pessoa pode
  só confirmar que o problema continua (“reforço”), o que ajuda a priorizar e evita duplicados.
- **Protocolo** `MAN-AAAA-NNNNNN`, sequencial por ano, gerado com UPSERT atômico.
  O acompanhamento público mostra só status e histórico público; com a chave do link de
  confirmação a pessoa também pode **avaliar** (1 a 5) e **reabrir** em até 7 dias.
- **Placas em PDF** (A6 ou A5) com QR code vetorial, nome do local e endereço escrito por extenso
  para quem não consegue ler QR code.

## Fase 3 – Fila da equipe e tempo real

- **Status:** Recebido → Em triagem → Agendado / Em execução / Aguardando material ou terceiro →
  Concluído; Recusado e Duplicado exigem justificativa, que aparece para quem avisou.
- **Prazos** por prioridade (Urgente 4 h, Alta 24 h, Média 72 h, Baixa 7 dias), com exceção por
  categoria (elétrica e hidráulica urgentes: 2 h). Prazos em horas corridas, para ficar simples de
  explicar; dá para mudar em *Categorias e prazos*.
- **Tempo real:** cada mudança faz `pg_notify`; cada processo do servidor mantém um `LISTEN` e
  repassa por SSE (`/api/tempo-real`). A tela chama `router.refresh()`. Escolhido em vez de
  WebSocket porque passa por qualquer proxy, reconecta sozinho e não exige outro serviço.
  Medido: 188 ms entre dois aparelhos.
- **Duas pessoas editando o mesmo chamado:** controle de versão otimista (`version`). Quem salvar
  por último recebe o aviso “outra pessoa alterou” e vê os dados novos, sem sobrescrever.
- Lista com filtros na URL (dá para salvar e compartilhar), quadro kanban, mapa por local e ações
  em massa. Notificações no sino e por Web Push.

## Fase 4 – Agenda e serviços preventivos

- **Serviços recorrentes** (diário, semanal, mensal, anual, com intervalo) geram **ordens de
  serviço** para os próximos 90 dias, a cada 6 horas e na inicialização. Idempotente: a chave
  `(serviço, data)` impede duplicar.
- Mensal no dia 31 cai no último dia do mês curto e volta ao 31 depois.
- Agenda nas visões dia, semana, mês e lista, juntando chamados agendados, ordens e eventos.
  Cada pessoa pode assinar a própria agenda no celular por um link iCal com token (revogável).
- Checklist por ordem, com marcação item a item.

## Fase 5 – Materiais, painel e relatórios

- **Solicitação de material:** rascunho → enviada (ganha número `MAT-AAAA-NNNNNN`) → em análise →
  aprovada (aguardando compra) ou recusada (com motivo) → atendida. Quando vem de um chamado, o
  chamado passa para “Aguardando material ou terceiro”.
- Os itens já têm campos para os módulos futuros: CATMAT/CATSER, natureza de despesa, item de ata
  e saldo do almoxarifado (ainda sem lógica).
- **Painel:** “Fila agora” (abertos, vencidos, aguardando, materiais para analisar) e “No período”
  (recebidos, tempo até concluir, % no prazo, satisfação). O tempo até concluir usa a **mediana**,
  porque um chamado esquecido por meses distorceria a média. Recusados e duplicados não entram
  nas contagens por local e categoria.
- Gráficos de barras de uma cor só, com o número escrito ao lado de cada barra: funcionam em
  leitor de tela, impressão e alto contraste sem depender da cor.
- **CSV** com `;` e BOM (abre direto no Excel em português) e proteção contra fórmulas (células que
  começam com `=`, `+`, `-` ou `@` recebem um apóstrofo). O CSV de chamados não traz nome nem
  contato de quem avisou. **PDF** de relatório gerado no servidor com Open Sans. Toda exportação
  fica no log de auditoria.

## Fase 6 – Módulos futuros, acessibilidade e implantação

- **Atas, Contratos, Orçamento e Almoxarifado** existem como manifestos `emBreve`, sem tabelas:
  aparecem para o administrador no menu “Em breve”, com a lista do que está previsto, e não podem
  ser ativados até ganharem código.
- **Fornecedores** ficam no core (serão usados por Manutenções, Contratos e Atas), com validação
  dos dígitos do CNPJ.
- **Formulários não perdem o que foi digitado** quando a validação falha (`useAcao`, WCAG 3.3.7);
  o React 19 limpava o formulário a cada envio.
- **Cores de status** viraram tokens semânticos (`sucesso`, `alerta`, `info`, `neutro`, `perigo`)
  com valores próprios no tema escuro e no alto contraste; o axe acusou contraste baixo no escuro.
- Links no meio do texto são sublinhados (WCAG 1.4.1).
- Fonte: só o subconjunto latino da Open Sans (cobre todo o português), 3 arquivos em vez de 6.
- **Resultados** (build de produção, celular simulado): Lighthouse acessibilidade 100, SEO 100,
  desempenho 93 a 99 conforme a página e a rodada, boas práticas 96 (o ponto que falta é o erro de
  console da barra gov.br, bloqueada no ambiente de desenvolvimento). axe sem violações WCAG 2.2
  AA em 22 telas, nos temas claro e escuro.
- **Implantação:** Docker Compose com PostgreSQL 16, MinIO, Caddy (HTTPS automático) e um
  contêiner que atualiza o IP no DuckDNS. O serviço `migrar` aplica as migrations e cria os dados
  iniciais (papéis, setores, categorias e prazos) a cada subida; não cria pessoas nem chamados de
  exemplo. A imagem não pôde ser construída no ambiente de desenvolvimento (limite de downloads
  do Docker Hub); a saída `standalone` foi testada fora do Docker, incluindo os PDFs.

## Publicação sem cartão de crédito (19/12/2026)

- A GEAD não quer informar cartão, o que exclui a Oracle Cloud. Escolhida a **Vercel (plano
  Hobby)** com **Neon** (PostgreSQL) e **Vercel Blob** (fotos), todos criados dentro da Vercel com
  login do GitHub e sem cartão. A opção Oracle + Docker continua no README.
- **Tempo real por consulta:** na Vercel uma conexão SSE aberta o dia todo gastaria a cota de
  memória provisionada do plano grátis. Nesse modo o navegador pergunta a cada 10 s, só com a aba
  visível, e os eventos ficam numa tabela (`core_evento_tempo_real`) apagada após 2 dias.
  Estimativa: cerca de 350 mil requisições por mês para 5 pessoas da equipe, abaixo do limite de
  1 milhão. `TEMPO_REAL=sse|consulta` força um dos modos.
- **Tarefa diária** (`/api/cron/diario`, Vercel Cron às 6h de Brasília): gera as ordens
  preventivas dos próximos 90 dias, sincroniza papéis e limpa eventos. O plano grátis só permite
  cron diário, o que basta porque as ordens são geradas com 90 dias de antecedência.
- **Fotos privadas** no Vercel Blob (`access: "private"`), entregues por `/api/arquivos/[id]` com
  conferência de acesso, como no MinIO.
- **Primeiro administrador sem terminal:** `/instalar` existe só enquanto não há nenhuma conta e
  pede o valor de `CRON_SECRET` como código de instalação, para que um estranho não consiga criar
  a conta antes da GEAD.
- A Vercel limita o corpo da requisição a 4,5 MB. As fotos já são reduzidas no celular antes do
  envio (até 3 fotos, cada uma com 1600 px e algumas centenas de KB), então o limite não é atingido.

## Duplicar locais

- A cópia fica no mesmo lugar do original e leva tipo, responsável, observações, ordem e
  situação. Chamados, QR codes impressos e histórico não são copiados.
- Opcionalmente leva todos os locais de dentro (em qualquer nível). Os códigos novos trocam o
  começo do código antigo pelo novo (`B-T-LAB1` dentro de `B-T`, copiado como `B-1`, vira
  `B-1-LAB1`). Se o código não começar assim, ou já existir, ou passar de 20 caracteres, o sistema
  sugere um livre (soma 1 ao número final ou acrescenta `-2`).
- Tudo é gravado numa única operação (`createMany`, ids gerados antes) para caber no tempo das
  transações do Neon mesmo com dezenas de ambientes, e fica registrado na auditoria como
  `duplicar`.

## Tema claro, novo visual e Contratos (dez/2026)

- **Tema claro:** o botão alternava entre "claro" e "escuro" a partir do que estava salvo, e não do
  que estava na tela. Com o sistema operacional no modo escuro, o primeiro clique escolhia
  "escuro" (nada mudava) e parecia não funcionar. Agora o botão sempre troca para o oposto do tema
  visível, e quem nunca escolheu continua seguindo o sistema.
- **Visual mais limpo:** fonte **Geist** (pacote `geist`, servida pelo próprio site, um arquivo
  variável), cinzas neutros, bordas finas, títulos em seminegrito, sem sombras e com menos verde
  (o verde do IFG fica em ações, links e na faixa do cabeçalho). Os campos usam um token próprio,
  `--borda-controle`, para manter 3:1 de contraste da borda (WCAG 1.4.11). Os PDFs (placas e
  relatórios) continuam com Open Sans, a fonte do manual da marca, para as placas já impressas
  ficarem iguais às novas.
- **Contratos** (`ctr_contrato`, `ctr_responsavel`, `ctr_marco`):
  - Tipos conforme a Lei 14.133 e a IN 5/2017: serviço contínuo com ou sem dedicação exclusiva
    de mão de obra, serviço por escopo, fornecimento (contínuo ou não), serviço de engenharia,
    obra, locação e outro.
  - Funções: gestor, fiscal técnico, fiscal administrativo e fiscal setorial, cada uma com
    titular ou substituto, portaria e data. A designação aponta para o **servidor** (não para a
    conta), para registrar quem ainda não usa o sistema. Se o servidor tem conta, ganha o papel
    "Fiscal ou gestor de contrato" (só consulta) automaticamente.
  - Prazos ("marcos"): prorrogação, repactuação, reajuste, termo aditivo, apostilamento e outro.
    Repactuação para contratos com mão de obra exclusiva (data-base da convenção coletiva);
    reajuste por índice para os demais (data do orçamento). Concluir uma prorrogação exige a nova
    data e atualiza a vigência; concluir repactuação ou reajuste pode atualizar o valor mensal.
    Em ambos os casos o próximo prazo do mesmo tipo é criado, respeitando o limite das
    prorrogações e o fim da vigência.
  - Datas de calendário em colunas `DATE` e mostradas em UTC, para não "voltar um dia" por causa
    do fuso. "Hoje" segue o calendário de Brasília.
  - Avisos (sino e push) para gestores e fiscais com conta 120, 90, 60, 30, 15 e 7 dias antes e no
    dia, pela tarefa diária. Um aviso igual no mesmo dia não se repete (o servidor próprio roda a
    tarefa a cada 6 horas).
  - O modelo já guarda o que a fiscalização vai precisar (tipo, valor mensal, vigência, fiscais
    por função) para os documentos de fiscalização com IA, tratados em outra frente.
- Módulos ganharam `ordem` no manifesto: Manutenções aparece antes de Contratos no menu e na
  visão geral.

## Fiscalização de contratos – etapa 1: base (dez/2026)

- **Regra de ouro:** nenhum valor calculado vem de IA. Glosa, líquido, somas e prazos são
  calculados no código, em **centavos inteiros**, com arredondamento meio para cima (BigInt para
  percentuais). Exemplo do critério de aceite: 3,5% de R$ 12.345,67 = R$ 432,10 de glosa e
  R$ 11.913,57 líquido.
- **Valor líquido** como o Contratos.gov.br: faturado + juros + multa − glosas. As retenções
  (INSS, IR, CSLL, PIS, COFINS, ISS) ficam registradas, mas quem retém é o setor financeiro;
  não entram no líquido do Instrumento de Cobrança.
- **Prazos (IN SEGES/ME 77/2022, art. 7º):** 10 dias úteis para liquidar, contados do recebimento
  da nota, e 10 dias úteis para pagar, contados da liquidação; metade (5 e 5) quando o valor da
  contratação não passa do limite do art. 75, II, da Lei 14.133. **Interpretação adotada:** o
  "valor da contratação" é o **valor global do contrato**. Sem valor global, usa o prazo cheio.
  Sem data de ateste, o prazo de pagamento é contado do último dia para liquidar. O limite fica
  na configuração (R$ 65.492,11 em 2026, Decreto 12.807/2025) porque muda todo ano.
- **Dias úteis:** segunda a sexta, sem os feriados nacionais (datas fixas e Paixão de Cristo).
  Carnaval e Corpus Christi são pontos facultativos e contam como dias úteis. Feriados locais
  não entram.
- **Prazo do Termo de Referência:** campo opcional no contrato (dias corridos). Se der uma data
  diferente da IN 77, a nota mostra um alerta para o fiscal decidir.
- **XML:** leitura determinística com `fast-xml-parser`, sem IA: NF-e (`nfeProc/NFe/infNFe`) e
  NFS-e do padrão nacional (`NFSe/infNFSe` com a DPS). PIS e COFINS só contam como retidos quando
  `tpRetPisCofins = 1`; ISS quando `tpRetISSQN` é 2 ou 3. Os dados lidos ficam em `dadosOrigem`
  para comparar com o que o fiscal confirmou.
- **Conferência:** erros bloqueiam a confirmação (CNPJ do emitente diferente da contratada,
  soma dos itens diferente do bruto, chave da NF-e inválida, competência fora da vigência, nota
  repetida). Alertas só avisam (tomador fora da lista, item sem associação, competência de
  outro mês). Qualquer edição ou glosa volta a nota para "a conferir".
- **Etapas:** rascunho → notas conferidas → documentos em revisão → provisório assinado →
  definitivo assinado → lançado no Contratos.gov.br → concluída, um passo por vez, com controle
  de versão (duas pessoas não avançam ao mesmo tempo). Notas e glosas só mudam em "rascunho".
- **Acesso:** permissão **e** designação no contrato. O papel de fiscal ganhou ver, editar,
  receber definitivo e usar IA, mas só vale nos contratos em que a pessoa está designada. Quem
  tem "Gestão de contratos" vê e edita todos. O **recebimento definitivo** exige designação como
  **gestor** do contrato (resposta da GEAD: cada fiscal tem seu próprio Termo de Recebimento
  Provisório; o definitivo é gerado e assinado pelo gestor). Os arquivos das notas só são
  servidos a quem pode ver a fiscalização daquele contrato; XML sempre como download.
- **Arquivos:** até 4 MB por arquivo, porque a Vercel limita o corpo da requisição a 4,5 MB. O
  envio direto para o Blob (para PDFs maiores) fica para a etapa da IA.
- **Processo eletrônico:** o câmpus usa o **SUAP**. Os textos para colar no processo (etapa 3)
  serão formatados para o editor do SUAP.

## Fiscalização de contratos – etapa 2: leitura de notas com IA (dez/2026)

- **XML primeiro, IA só para PDF e foto.** A IA (Claude, pelo SDK oficial `@anthropic-ai/sdk`, só
  no servidor) transcreve os campos com **saída estruturada** (esquema Zod). O código converte e
  confere tudo de novo: valores em texto viram centavos, CNPJ e chave precisam ter o número certo
  de dígitos, datas precisam existir. O que vier em formato errado fica vazio, nunca é "corrigido".
  Somas, glosa, líquido e prazos continuam calculados só no código.
- **Modelo:** `claude-sonnet-5-5` (variável `IA_MODELO`), esforço médio. Com recuperação
  automática no servidor da Anthropic (`fallbacks: "default"`) se um filtro de segurança recusar.
  O SDK repete sozinho em 429, 529 e erros de rede (2 vezes, com espera crescente); cada tentativa
  tem 75 s. Falha vira a mensagem "Não consegui ler esta nota agora. Você pode preencher os campos
  à mão." e o PDF abre ao lado do formulário.
- **Tempo da Vercel:** no Hobby, uma função pode durar até 300 s. A tela manda **um arquivo por
  chamada**, mostra "Lendo 2 de 3…" e a página da fiscalização declara `maxDuration = 300`.
- **Envio direto ao Blob:** na Vercel, PDFs e fotos vão do navegador direto ao Vercel Blob
  (privado), até 20 MB, com token emitido só para quem pode editar aquela fiscalização e só na
  pasta `contratos/notas/`. O servidor confere tamanho e tipo no próprio Blob antes de registrar.
  Fora da Vercel (disco ou MinIO), o arquivo passa pelo servidor, até 10 MB. O XML (até 1 MB)
  sempre passa pelo servidor.
- **Confiança por campo:** a IA classifica cada campo como alta, média ou baixa. Média e baixa
  aparecem em amarelo ao lado do campo. Sem CNPJ do emitente legível, a nota nasce com o da
  contratada marcado como baixa confiança. Sem número ou data de emissão, a nota não é criada e
  o fiscal digita ao lado do documento.
- **Item do contrato:** sugerido por valor unitário igual (até 1 centavo) e por palavras em comum
  na descrição. É só sugestão; o fiscal troca na edição.
- **Registro e limite:** cada chamada grava tarefa, versão do prompt, modelo, tokens, custo
  estimado (tabela de preços no código), duração, quem pediu e se deu certo. A resposta não é
  guardada. O limite mensal é em **tokens** (não em reais, para não depender de câmbio); ao
  atingir, a leitura para e o fluxo segue à mão.
- **LGPD e sigilo:** só o arquivo da nota vai para a IA. Na primeira vez, a tela explica o que é
  enviado e pede que folhas de pagamento e documentos com CPF e salário de terceirizados não sejam
  enviados para leitura automática (mascarar CPF dentro de um PDF não é confiável). Base legal:
  execução de políticas públicas e cumprimento de obrigação legal da administração (LGPD, art. 7º,
  II e III, e art. 23), no limite do necessário para fiscalizar o contrato (art. 6º, III). Os
  arquivos são privados e servidos por `/api/arquivos/[id]` com conferência de acesso.
- **Instruções escondidas:** o prompt do sistema diz que o documento é dado, nunca instrução, e a
  resposta só pode sair no formato do esquema. Mesmo assim, nada que a IA devolve é usado sem a
  conferência do código e a confirmação do fiscal.
- **Testes:** a leitura é testada com respostas simuladas (nenhuma chamada real à API nos testes).

## Fiscalização de contratos – etapa 3: modelos e documentos (dez/2026)

- **SUAP** é o sistema de processo eletrônico do câmpus (resposta da GEAD). O botão “Copiar para
  o SUAP” copia o documento como HTML (com texto simples de reserva), que o editor do SUAP aceita
  ao colar. Não há integração direta com o SUAP.
- **Quem assina cada termo** (resposta da GEAD): cada fiscal tem o seu Termo de Recebimento
  Provisório; o Definitivo é gerado e aprovado pelo gestor do contrato. Regras no código:
  o provisório só pode ser gerado por quem está designado como fiscal (técnico, administrativo ou
  setorial) e é dele; para avançar a “Recebimento provisório assinado” precisa existir ao menos um
  provisório e todos os gerados precisam estar aprovados (um fiscal ausente não trava o mês); o
  definitivo só pode ser gerado nessa etapa, com todos os provisórios aprovados, por quem tem a
  permissão `contratos.fiscalizacao.receber-definitivo` e está designado como gestor
  (Decreto nº 11.246/2022, alterado pelo Decreto nº 13.031/2026). Depois do recebimento
  definitivo, nenhum documento é gerado de novo sem voltar a etapa.
- **Modelos em .docx com docxtemplater** (marcadores `{{campo}}`, listas `{{#notas}}…{{/notas}}`).
  O preenchimento é só do código: a IA nunca escreve valores. Cabeçalho, rodapé e tabelas são
  preservados (testado). Versões: cada documento gerado guarda a versão do modelo e os dados de
  entrada.
- **Marcação de documento real:** a IA (prompt `marcacao-modelo/1`) recebe só o texto e a lista de
  campos e devolve trecho → campo. O código descarta trecho que não existe no texto e campo fora do
  catálogo, e nada é aplicado sem a pessoa marcar a linha. Sem IA, a pessoa indica os trechos à mão.
  Os trechos originais ficam guardados para a conferência de “valor herdado”.
- **Conferências antes de aprovar:** marcador sem valor, sobra de `{{`, valor líquido das notas e
  mês de referência ausentes, texto do modelo original no resultado são **erros** (bloqueiam a
  aprovação); número de outro contrato e textos livres em branco são **alertas**.
- **Textos livres com IA** (prompt `textos-documento/1`): vai à IA só contrato, objeto, empresa,
  mês, números e valores das notas e glosas, já calculados. Sem CPF, SIAPE, nomes de fiscais ou
  arquivos. Se o texto citar alguma quantia que não esteja nos dados enviados, ele é descartado.
  A IA só preenche campos em branco; o trecho sugerido aparece destacado até ser editado.
- **PDF pelo navegador:** a página de impressão (`/api/contratos/documentos/[id]/imprimir`)
  abre o diálogo de impressão em A4; “Salvar como PDF” gera o arquivo. Converter .docx em PDF no
  servidor exigiria LibreOffice, que não roda na Vercel Hobby.
- Modelos e documentos gerados são privados, servidos por `/api/arquivos/[id]` com a mesma
  conferência de acesso da fiscalização (modelos: quem consulta contratos ou gerencia modelos).
- O seed (demonstração e dados iniciais de produção) cria os quatro tipos de documento e um
  modelo padrão de cada, sem mexer em modelos que já existam.
- O uso de IA em leitura de notas, marcação e textos agora exige também a permissão
  `contratos.ia.usar`; sem ela, tudo segue no modo manual.

## Fiscalização de contratos – etapa 4: Lista de Verificação com IA (dez/2026)

- **Itens no modelo, cópia no mês:** os itens ficam no modelo de Lista de Verificação
  (`ctr_item_verificacao`). Ao abrir a lista do mês, eles são copiados para
  `ctr_resposta_verificacao`; mudar o modelo depois não altera meses já abertos. Modelo sem itens
  usa a lista padrão do tipo de contrato. O seed cria variações por tipo (dedicação exclusiva,
  fornecimento, fornecimento contínuo) e a geral, com itens baseados nos modelos da AGU e do
  Compras.gov.br.
- **Um documento por chamada da IA** (prompt `verificacao-documentos/1`), com o progresso na tela:
  cabe no limite de 300 s da Vercel Hobby mesmo com muitos documentos.
- **Toda sugestão tem fonte:** página e trecho copiado do documento. O código descarta sugestão sem
  página válida, sem trecho ou para item inexistente; o item fica “a verificar pelo fiscal”.
  “Não conforme” de um documento não é apagado por “conforme” de outro. A IA nunca preenche a
  resposta final: o botão “Usar as sugestões” só marca na tela, e o fiscal salva.
- **LGPD:** folhas e comprovantes podem ter CPF e salário de terceirizados. Não há como mascarar
  dentro do PDF antes do envio sem OCR próprio; por isso: aviso na primeira vez recomendando enviar
  guias, certidões e resumos em vez da folha completa; o prompt proíbe reproduzir CPF e salários; o
  código mascara qualquer CPF nas observações e trechos guardados; a resposta completa da IA não é
  guardada. Base legal: execução de contrato e cumprimento de obrigação legal de fiscalização (LGPD,
  art. 7º, II e III, e art. 23), com o mínimo de dados necessário (art. 6º, III).
- A Lista gerada usa as respostas do fiscal. Item obrigatório sem resposta (ou lista não respondida)
  é **erro** na conferência e bloqueia a aprovação do documento. Salvar as respostas gera a Lista de
  novo, se ela ainda estiver em revisão.
- A lista fica aberta até o recebimento provisório. Lista de Verificação e Relatório são um por mês
  (quem gera de novo passa a responder por eles); o termo provisório continua um por fiscal.

## Fiscalização de contratos – etapa 5: guia do Contratos.gov.br (dez/2026)

- **O guia é dado:** abas, campos, ajudas, alertas, caminho de acesso e link do manual ficam em
  `ctr_guia` e `ctr_guia_campo`, editáveis em Contratos › Guia do Contratos.gov.br. Cada gravação
  cria uma versão (com a data de conferência); vale a mais recente. A versão 1 vem do seed, montada
  com os tutoriais de 2025 e 2026 (UFJF, UFSM, INPE, IFES) e o manual oficial: 6 abas.
- **De onde vem cada valor** é escolhido numa lista fechada de origens no código
  (`guia/origens.ts`), para que um campo editado nunca mostre um valor calculado errado. Todos os
  valores são os mesmos da tela da nota e dos termos (glosa, líquido, prazos da IN 77/2022).
- Formatação do Contratos.gov.br: datas dd/mm/aaaa; valores com vírgula decimal, separador de
  milhar e sem símbolo de moeda; quantidades e valores unitários sem separador de milhar.
- **Referência:** com um só mês, o valor é o total faturado; com meses extras, o guia pede para
  dividir conforme a nota (o sistema não inventa a divisão).
- **Data de liquidação:** data do ateste da nota ou, sem ela, a da aprovação do Termo de
  Recebimento Definitivo. **Atestado por:** quem aprovou o definitivo (ou o gestor titular).
- Sem automação do site do governo: o guia é para copiar e conferir; quem lança é o fiscal, que
  marca a nota como lançada com a data.

## Fiscalização de contratos – etapa 6: acabamento (dez/2026)

- **Minhas pendências** (página e cartão no painel): calculadas a cada acesso a partir das
  designações ativas da pessoa, sem tabela própria. Grupos: notas a conferir, Lista de Verificação,
  o próprio termo provisório, definitivo (gestor) e notas a lançar (fiscal técnico ou gestor).
- **Avisos por etapa:** notas conferidas → fiscais; provisório assinado → gestor; definitivo
  assinado → fiscal técnico. Só ao avançar, e nunca para quem fez a mudança.
- **Consumo da IA:** por uso no mês (chamadas, chamadas sem resposta útil, tokens, custo) e por mês
  nos últimos seis, somados a partir de `ctr_execucao_ia`.
- **Ficou de fora, de propósito:** sugestão de fundamentação de glosa pela IA (o resumo de
  ocorrências dos documentos já cobre o texto, e o fundamento depende do contrato e do IMR, que o
  fiscal conhece) e o vínculo de glosa com chamados de manutenção na tela (o campo existe no banco
  para uso futuro).
- Acessibilidade: todas as telas novas passam no axe (WCAG 2.2 AA) nos testes de ponta a ponta, no
  tema claro e, para as listas e configurações, no escuro.

## Dois visuais: IFG e Liquid Glass (dez/2026)

- **Escolha de cada pessoa**, em "Aparência" no topo, guardada no navegador. O padrão é o **IFG**,
  por ser o site de uma instituição pública; o **Liquid Glass** é opcional. Os dois têm tema claro
  e escuro, e o alto contraste vale por cima de ambos.
- **IFG:** verde e vermelho do manual da marca (2015), barra de vidro verde e uma malha de módulos
  ao fundo com as proporções do manual (canto de 10% e espaço de 20% do módulo). A malha é fundo,
  não uma versão da marca: o logotipo continua sem alteração, sobre placa branca.
- **Liquid Glass:** painéis flutuantes, botões em cápsula e um fundo de cores que muda aos poucos
  conforme a área (Manutenções, Contratos, Administração). Seguindo as Human Interface Guidelines
  da Apple, o vidro com desfoque fica só na **navegação**; cartões e tabelas são translúcidos sem
  desfoque, o que também evita peso em celulares simples. A refração na borda da barra usa filtro
  SVG e só aparece em navegadores Chromium; nos outros fica o desfoque comum.
- **Referências:** Apple (materiais), Linear (camadas de brilho e navegação mais discreta que o
  conteúdo), Stripe (fundo de cores em movimento) e Aave (lente em SVG).
- **Fonte Figtree** no lugar da Geist: geométrica, com algarismos tabulares, 20 KB. Os PDFs seguem
  com Open Sans.
- **Tema:** `data-tema` guarda a escolha e `data-modo` o que vale na tela. O script do `<head>`
  sempre define `data-modo`, então cada paleta escura é escrita uma vez só. Sem JavaScript, vale o
  tema claro.
- **Movimento:** botões cedem ao toque e a troca de visual ou tema se abre a partir do botão. "Reduzir
  movimento", "reduzir transparência" e "mais contraste" do sistema desligam os efeitos.
- **Menu do celular:** abria com só 32 px de altura, porque o desfoque da barra prendia o painel
  fixo dentro dela. O desfoque foi para um `::before` e o menu agora ocupa a tela e fecha ao navegar.
- **Contraste** medido nos pixels da tela (o axe não avalia texto sobre gradiente): 4,5:1 ou mais no
  texto comum e 3:1 no texto grande, nos quatro temas.

## Transições mais rápidas (dez/2026)

- A GEAD achou as transições lentas. Medido: a tela nova chegava em 40 a 90 ms, mas o esmaecer
  segurava o conteúdo por mais 0,25 s, e no Liquid Glass o fundo levava 1,2 s para trocar de cor.
- **Saiu** o esmaecer entre telas (o conteúdo aparece assim que chega) e o movimento contínuo do
  fundo, que obrigava o navegador a refazer o desfoque do vidro a cada quadro. O fundo agora se
  desloca só com a rolagem.
- **Ficou mais curto:** cor do fundo 0,35 s, troca de visual ou tema 0,24 s, botões, cartões, menus
  e painéis entre 0,12 e 0,2 s.
- **Entrou** a marcação imediata do item do menu no clique, enquanto o servidor responde.

## Navegação mais rápida entre as telas (dez/2026)

- Depois de encurtar os efeitos, a GEAD ainda achou a troca de telas lenta. A demora estava nas
  consultas em sequência: com 120 ms entre o servidor e o banco (simulado), cada clique levava de
  0,7 a 1,3 s, e nada mudava na tela até o fim.
- **Resposta imediata:** cada área tem um `loading.tsx`, com o desenho da tela enquanto os dados chegam.
- **Busca antecipada:** o menu busca a tela quando o ponteiro ou o foco para no item por 50 ms.
- **Cópia de 30 s no navegador** (`staleTimes`): voltar a uma tela recente é imediato. Avisos de
  tempo real e ações que salvam descartam a cópia. Por isso, toda server action que grava precisa
  chamar `revalidatePath`, mesmo quando termina em `redirect`. O preço: uma mudança feita por outra
  pessoa em Contratos, que não tem tempo real, pode levar até 30 s para aparecer.
- **Menos idas ao banco:** usuário, papéis e módulos saem juntos; início, agenda, mapa, placas e
  nomes dos responsáveis também consultam em paralelo.
- **Conexões prontas por 60 s** (o padrão era 10 s) e, na Vercel, sem sincronizar papéis ao acordar:
  isso já acontece na publicação e na tarefa diária.
- **Região:** o servidor passou de Virgínia (`iad1`, padrão da Vercel) para São Paulo (`gru1`), em
  `vercel.json`. No site publicado, uma única consulta ao banco somava cerca de 115 ms, a distância
  típica entre Virgínia e São Paulo. Se o banco mudar de região, mude aqui também.

## Redefinição de senha por e-mail (dez/2026)

- A GEAD pediu "Esqueci minha senha", o que muda a decisão anterior de não enviar e-mails. Só este
  link é enviado; avisos e prazos continuam no sistema e no navegador.
- **SMTP com `nodemailer`**, padrão Gmail com senha de app: não exige domínio próprio nem cartão, e
  serve também para o SMTP institucional. Sem `SMTP_USUARIO` e `SMTP_SENHA`, a tela de login volta
  a orientar a procurar o administrador.
- **Link:** código aleatório de 256 bits, guardado só como hash, vale 1 hora e uma vez. Abrir o link
  não gasta o código (antivírus de e-mail abrem links sozinhos); só salvar a nova senha gasta. O
  endereço vem de `APP_URL`, nunca do cabeçalho da requisição.
- **A resposta é igual** com ou sem conta cadastrada. A busca e o envio acontecem depois da resposta
  (`after`), para que o tempo também não revele quem tem conta. O `after` não garante a entrega;
  se falhar, fica em `[email]` nos registros e a pessoa pede de novo.
- **Limites por hora:** 3 e-mails por conta e 20 por rede (o câmpus sai por poucos endereços).
- **Ao redefinir:** desbloqueia a conta, cancela os outros links e encerra os logins anteriores em todos
  os aparelhos (`sessoesDesde`). Trocar o e-mail ou a senha por outro caminho cancela links pendentes.
- **Olho para ver a senha** (`CampoSenha`) no login, na redefinição, em Minha conta e na instalação.

## Busca de servidores no SUAP (dez/2026)

- A GEAD pediu para buscar os servidores no SUAP ao cadastrar pessoas, com Senador Canedo já marcado
  e a opção de incluir outros câmpus e a Reitoria.
- **API:** `GET /api/v2/rh/unidades-organizacionais/` e `GET /api/v2/rh/servidores/`, listadas em
  https://suap.ifg.edu.br/api/docs/. O filtro `campus` (sigla) e os nomes dos campos vêm do uso da
  mesma API em outros institutos; falta confirmar com uma credencial do IFG. Por isso a leitura aceita
  variações (texto ou objeto, sigla ou nome) e o resultado é filtrado de novo pela unidade.
- **Cópia local por 24 h** (`core_servidor_suap`): a busca é imediata, funciona com o SUAP fora do ar
  e faz poucos pedidos. Guarda só dados funcionais, sem CPF, e não dá acesso a ninguém.
- **Credencial de serviço**, nunca a senha pessoal de alguém. O token só vai para `SUAP_URL`: o
  sistema não segue redirecionamentos nem o endereço `next` das páginas.
- **Proteção contra robôs (Radware):** o SUAP desvia acessos automáticos para um captcha. O sistema
  não tenta contornar; mostra que o acesso precisa ser liberado pela TI.
- Estagiários ficam fora da busca. O setor só é preenchido para quem é do câmpus. O e-mail é digitado
  quando o SUAP não o informa, porque é o login da pessoa.

## Extensão do Chrome para os servidores do SUAP (dez/2026)

- A GEAD preferiu não depender de uma credencial da TI. A API do SUAP não aceita o login do navegador
  (responde 401), mas a tela **Gestão de Pessoas › Servidores** mostra à pessoa logada matrícula, e-mail,
  cargo, situação e setor. A extensão lê essa tela.
- **Só age no clique**, na aba do SUAP que já está aberta e com o que a conta já pode ver. Não guarda senha
  nem cookies e só tem acesso a dois endereços: o SUAP e o portal. Se o SUAP pedir verificação, ela para.
- **Poucos pedidos:** usa o "Mostrar tudo" (Senador Canedo: 2 páginas); nas listas longas, uma página por
  segundo. Exige um câmpus por vez.
- **Lista pela metade não é enviada:** o total lido precisa bater com o que o SUAP informa, porque o envio
  troca a cópia daquele câmpus.
- **O envio sai da própria aba do portal**, com o login de administrador, para `POST /api/admin/suap`. Fica
  na auditoria. Telefones e fotos não são lidos.
- A sigla do câmpus vem do começo dos setores (`SEN-CRA` dá `SEN`). O setor `GA` do SUAP é a nossa `GEAD`.
- **Ponto fraco:** se o SUAP mudar a tela, a extensão precisa de ajuste em `extensao/coletor.js`.
- A API com credencial (seção anterior) continua disponível como alternativa.
