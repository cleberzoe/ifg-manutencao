# Prompt: Sistema de Gestão de Manutenções – IFG Câmpus Senador Canedo

Dec 19, 2026 · @Cleber

## Como usar este prompt

Copie todo o texto a partir da seção “Contexto e objetivo” e cole como primeira mensagem em uma sessão do Claude Code aberta no repositório `cleberzoe/ifg-manutencao`. O prompt pede que o agente entregue o sistema em fases, com o módulo de Manutenções completo primeiro e a estrutura dos módulos futuros apenas preparada.

As cores e fontes vêm do Manual de Aplicação da Marca dos Institutos Federais (edição 2015), o mesmo que a página de [Comunicação do Câmpus Senador Canedo](https://www.ifg.edu.br/senadorcanedo/comunicacao?showall=&start=3) indica como obrigatório. Os dados técnicos do login vêm do [roteiro de integração do Login Único gov.br](https://acesso.gov.br/roteiro-tecnico/iniciarintegracao.html).

## Contexto e objetivo do sistema

Você vai construir o **Portal da Gerência de Administração do IFG – Câmpus Senador Canedo**, uma aplicação web responsiva (PWA) em português do Brasil. O primeiro módulo é **Manutenções**. Use todos os plugins e skills instalados que ajudarem, em especial frontend-design, design-systems, ux-writing, interaction-design e accessibility-audit.

O problema central a resolver agora é a comunicação entre a comunidade acadêmica e a Gerência de Administração (GEAD). Hoje, problemas nos ambientes do câmpus (lâmpada queimada, vazamento, ar-condicionado parado, carteira quebrada, falta de limpeza) não chegam à equipe de forma organizada. O sistema deve:

1. Permitir que qualquer pessoa, inclusive visitantes sem login, informe um problema lendo um QR code fixado no local, em menos de 1 minuto.
2. Transformar cada aviso em um chamado rastreável, com número de protocolo e acompanhamento público do andamento.
3. Dar à equipe de Administração e Manutenção uma fila de trabalho clara para triar, atribuir, agendar e concluir chamados.
4. Registrar atividades e serviços planejados (manutenção preventiva, serviços terceirizados) em uma agenda compartilhada.
5. Permitir que servidores solicitem a aquisição de novos materiais.
6. Funcionar em vários dispositivos ao mesmo tempo (celular, tablet, computador), com os mesmos dados atualizados em tempo real.
7. Ter uma estrutura modular pronta para receber, no futuro, os módulos de Adesão a Atas de Registro de Preços, Controle de Contratos, Controle Orçamentário e Almoxarifado.

Prioridade absoluta: o fluxo de reportar um problema precisa ser simples, intuitivo e acessível. Se uma decisão de projeto deixar esse fluxo mais lento ou confuso, escolha a alternativa mais simples.

## Perfis de usuário e autenticação

O SouGov.br não oferece login próprio para sistemas de terceiros: ele usa a conta gov.br do servidor. Por isso, integre o **Login Único gov.br** (OpenID Connect) e reconheça o servidor pelo CPF retornado, cruzando com o cadastro de servidores do câmpus.

| Perfil | Como entra | O que pode fazer |
| --- | --- | --- |
| Público (visitante, estudante, terceirizado) | Sem login, via QR code ou link | Abrir aviso, anexar foto, acompanhar pelo protocolo |
| Servidor | gov.br, CPF presente no cadastro de servidores | Tudo do público, histórico dos seus avisos, solicitar materiais, ver agenda |
| Técnico de manutenção | gov.br + papel atribuído | Ver fila, receber atribuições, atualizar status, registrar serviço executado |
| Gestor da GEAD | gov.br + papel atribuído | Triar, priorizar, atribuir, agendar, aprovar materiais, ver painéis |
| Administrador do sistema | gov.br + papel atribuído | Usuários, papéis, locais, categorias, QR codes, módulos |

Requisitos de implementação:

- Fluxo Authorization Code com PKCE (S256), escopos `openid email profile govbr_confiabilidades_idtoken`. Homologação em `https://sso.staging.acesso.gov.br`; a URL de produção e o client\_id vêm por variável de ambiente, após o pedido de integração feito pelo órgão no portal gov.br.
- Ler o CPF (`sub`), nome, e-mail e `reliability_info.level` (bronze, silver, gold) do id\_token. Exigir nível prata ou ouro para os perfis de equipe; bronze basta para servidor comum.
- Cadastro de servidores (CPF, nome, SIAPE, setor, cargo) importável por planilha CSV. Deixe uma interface `ServidorDirectory` para trocar a fonte depois (SUAP, API SIAPE ou outra).
- Enquanto a integração gov.br não for aprovada, oferecer um provedor de desenvolvimento (login local com e-mail e senha), desligável por variável de ambiente.
- Controle de acesso por papel e por módulo (RBAC): um usuário pode ser gestor em Manutenções e apenas leitor em Contratos.
- Armazenar o CPF com hash ou criptografia em repouso, exibir mascarado (\***.456.789-**) e seguir a LGPD: aviso de privacidade no formulário público e coleta mínima de dados.

## Funcionalidades do módulo de Manutenções

### 1. Locais e QR codes

- Cadastro hierárquico de locais: Bloco → Pavimento → Ambiente (ex.: Bloco B → Térreo → Laboratório de Informática 2), com código curto único (ex.: `B-T-LAB2`), foto e responsável.
- Gerar um QR code por local, apontando para `/r/{codigo}`. O formulário já abre com o local preenchido.
- Impressão em lote de placas A5/A6 em PDF, com a marca do IFG Senador Canedo, o nome do local, o QR code e a frase “Viu algum problema aqui? Aponte a câmera e avise a Gerência de Administração.” Incluir o link curto escrito por extenso para quem não consegue ler QR code.
- QR code genérico (sem local) para murais e site, com seleção do local por busca e por lista de blocos.

### 2. Aviso público (o fluxo mais importante)

Tela única, pensada para celular, concluída em até 3 toques além do texto:

1. Local já preenchido pelo QR code (com opção “não é este local”).
2. Tipo do problema em botões grandes com ícone: Elétrica, Hidráulica, Ar-condicionado, Mobiliário, Limpeza, Informática/Rede, Estrutura/Pintura, Segurança, Jardinagem, Outro.
3. Descrição curta (opcional se houver foto) e até 3 fotos tiradas direto da câmera, comprimidas no navegador antes do envio.
4. Opcional: nome, e-mail ou telefone para receber retorno. Marcar “é urgente / há risco” (fio exposto, vazamento grande).
5. Tela de confirmação com número de protocolo (ex.: `MAN-2027-000123`), link de acompanhamento e opção de receber atualizações por e-mail.

Antes de enviar, mostrar avisos já abertos no mesmo local e categoria (“Já recebemos um aviso parecido. Quer apenas confirmar que o problema continua?”), contando como reforço em vez de duplicar. Proteger contra abuso com limite de envios por IP, campo honeypot e captcha discreto só quando houver suspeita.

### 3. Gestão dos chamados (equipe)

- Ciclo de status: Recebido → Em triagem → Agendado → Em execução → Aguardando material ou terceiro → Concluído, além de Recusado ou Duplicado com justificativa obrigatória.
- Prioridade (Baixa, Média, Alta, Urgente) com prazo de atendimento configurável por categoria e prioridade. Destacar chamados vencendo ou vencidos.
- Atribuir a um técnico, equipe interna ou empresa terceirizada (vincular ao contrato, preparando o futuro módulo de Contratos).
- Linha do tempo de cada chamado com comentários internos, comentários públicos, fotos de antes e depois, materiais usados e horas gastas.
- Visões: lista com filtros salvos, quadro kanban por status e mapa por bloco/local. Ações em massa (atribuir, mudar status).
- O solicitante pode avaliar o atendimento (1 a 5 estrelas e comentário) quando o chamado for concluído, e reabrir em até 7 dias.

### 4. Atividades, serviços e agenda

- Cadastro de serviços recorrentes (manutenção preventiva): limpeza de caixa d’água, troca de filtros de ar-condicionado, recarga de extintores, dedetização, poda. Cada um com periodicidade, locais, responsável e checklist.
- Geração automática das ordens de serviço futuras a partir da periodicidade.
- Agenda compartilhada (visões dia, semana, mês e lista) com chamados agendados, serviços preventivos, visitas de terceirizados e indisponibilidade de espaços. Exportação iCal para o Google Agenda ou Outlook dos técnicos.

### 5. Solicitação de aquisição de materiais

- Servidores e técnicos pedem materiais: descrição, quantidade, unidade, justificativa, local ou chamado relacionado, urgência e fotos ou links de referência.
- Fluxo: Rascunho → Enviada → Em análise pela GEAD → Aprovada (aguardando compra) ou Recusada → Atendida. Comentários em cada etapa.
- Campos preparados para o futuro: código CATMAT/CATSER, item de Ata de Registro de Preços, saldo em almoxarifado e natureza de despesa, ainda sem lógica, só para não precisar migrar dados depois.
- Um chamado pode gerar uma solicitação de material com um clique, ficando com status “Aguardando material”.

### 6. Notificações e acompanhamento

- Página pública de acompanhamento por protocolo, sem login, mostrando apenas status, datas e comentários públicos.
- E-mail ao solicitante a cada mudança de status (se informou e-mail). Notificações no navegador (Web Push) para a equipe.
- Atualização em tempo real nas telas da equipe: quando alguém muda um chamado, todos os dispositivos abertos veem a mudança sem recarregar.

### 7. Painel e relatórios

- Painel inicial da GEAD: chamados abertos por status, vencidos, tempo médio de atendimento, top 10 locais com mais avisos, avisos por categoria no mês, satisfação média.
- Exportação CSV e PDF dos chamados e solicitações, com filtros por período, local, categoria e responsável.

## Arquitetura, tecnologia e acesso simultâneo

Use um **monólito modular**: uma única aplicação e um único banco, com cada módulo isolado em sua pasta e se comunicando com os outros só por interfaces e eventos. É simples de hospedar no câmpus e fácil de crescer.

Stack sugerida (justifique se trocar algo):

- Next.js (App Router) com TypeScript estrito, renderização no servidor e Server Actions.
- PostgreSQL com Prisma (migrations versionadas). Um schema por módulo ou prefixo de tabela por módulo.
- Auth.js com provedor OIDC personalizado para o gov.br e provedor local de desenvolvimento.
- Tailwind CSS com shadcn/ui, tokens de design centralizados (ver identidade visual).
- Tempo real com Server-Sent Events alimentados por PostgreSQL LISTEN/NOTIFY, sem serviço extra. Atualização otimista na interface e controle de concorrência por versão (campo `version`) para que duas pessoas editando o mesmo chamado não se sobrescrevam sem aviso.
- Armazenamento de fotos compatível com S3 (MinIO no câmpus), com redimensionamento e remoção de metadados EXIF de localização.
- PWA instalável, com fila offline para o formulário público: se a rede do câmpus cair, o aviso é enviado quando a conexão voltar.
- Docker Compose (app, Postgres, MinIO, proxy com HTTPS) para rodar em um servidor do câmpus ou na nuvem.

Estrutura de pastas esperada:

```
src/
  core/            # autenticação, usuários, papéis (RBAC), locais, auditoria,
                   # arquivos, notificações, tempo real, registro de módulos
  modules/
    manutencao/    # implementar agora: chamados, QR, agenda, serviços, materiais
    atas/          # esqueleto: Adesão a Atas de Registro de Preços
    contratos/     # esqueleto: Controle de Contratos
    orcamento/     # esqueleto: Controle Orçamentário
    almoxarifado/  # esqueleto: Almoxarifado
  ui/              # design system IFG (tokens, componentes)
```

Cada módulo exporta um manifesto (`module.ts`) com nome, ícone, rotas, itens de menu, permissões e se está ativo. O menu, as permissões e o painel inicial se montam a partir dos manifestos. Os módulos futuros entram só como manifesto desativado e uma página “em breve”, sem tabelas.

Serviços compartilhados que os módulos futuros vão reusar: cadastro de locais, cadastro de setores e servidores, fornecedores (CNPJ), anexos, log de auditoria (quem fez o quê e quando), numeração de protocolos, geração de PDF a partir de modelos e fluxo de aprovação genérico.

## Identidade visual IFG e usabilidade

Siga o Manual de Aplicação da Marca dos Institutos Federais (2015), exigido pela página de Comunicação do Câmpus Senador Canedo. Use as marcas oficiais do câmpus (versões resumida e vertical) baixadas da página de [Comunicação do Câmpus Senador Canedo](https://www.ifg.edu.br/senadorcanedo/comunicacao?showall=&start=3) e salve-as em `public/marca/`.

| Token | Uso | HEX | RGB | Pantone |
| --- | --- | --- | --- | --- |
| `ifg-verde` | Cor principal: cabeçalho, botões primários, links | #2F9E41 | 50, 160, 65 | 362 C |
| `ifg-vermelho` | Destaque pontual, alertas e urgência (não usar como fundo grande) | #CD191E | 200, 25, 30 | 187 C |
| `ifg-preto` | Texto | #000000 | 0, 0, 0 | Process Black C |

- Tipografia: **Open Sans** (Regular, Semibold e Bold), servida localmente pelo `next/font`, sem depender do Google Fonts em produção.
- Derive uma escala de tons do verde (50 a 900) e cinzas neutros para fundos, bordas e estados. Gere variante de alto contraste e modo escuro respeitando a preferência do sistema.
- Contraste mínimo WCAG 2.2 AA. Se branco sobre #2F9E41 não atingir 4,5:1 em texto pequeno, use um tom mais escuro do verde para botões e texto e mantenha o verde oficial em áreas grandes e na marca.
- Marca: área de proteção de 1 módulo ao redor, nunca menor que 30 px, sem distorcer, recolorir ou aplicar sombra.
- Status sempre com cor + ícone + texto, nunca só cor.

Usabilidade:

- Mobile first. Áreas de toque de no mínimo 44×44 px, um assunto por tela, botão principal sempre visível.
- Linguagem simples e acolhedora, sem jargão administrativo na parte pública (“Avisar um problema”, e não “Abertura de chamado de manutenção corretiva”). Use a skill ux-writing para revisar todos os textos.
- Mensagens de erro que dizem o que fazer. Estados vazios, de carregamento e de sucesso desenhados.
- Acessibilidade: navegação por teclado, leitores de tela, rótulos em todos os campos, foco visível, suporte ao VLibras (widget oficial do governo).
- Barra do Governo Federal (barra gov.br) no topo das páginas públicas, como exigem os sites do governo.
- Antes de entregar, rode as skills design-critique e accessibility-audit nas telas principais e corrija o que encontrarem.

## Modelo de dados, entregas e critérios de aceite

Entidades mínimas (todas com `createdAt`, `updatedAt`, `createdBy` e registro no log de auditoria):

- **core:** Usuario, Servidor, Papel, PermissaoModulo, Setor, Local (hierárquico), Anexo, Notificacao, LogAuditoria, Protocolo, Fornecedor.
- **manutencao:** Chamado, ChamadoEvento (linha do tempo), Categoria, PrazoAtendimento, Atribuicao, ServicoRecorrente, OrdemServico, ChecklistItem, EventoAgenda, SolicitacaoMaterial, ItemSolicitacao, AvaliacaoAtendimento, QrCode.

Entregue em fases, com commit e PR ao fim de cada uma:

1. **Fundação:** projeto, Docker Compose, design system IFG, autenticação (gov.br + local), RBAC, registro de módulos, cadastro de locais e servidores.
2. **Aviso público:** QR codes, placas em PDF, formulário público, protocolo e acompanhamento público.
3. **Gestão da equipe:** fila, kanban, atribuição, prazos, tempo real e notificações.
4. **Agenda e serviços recorrentes.**
5. **Solicitação de materiais, painel e relatórios.**
6. **Esqueletos dos módulos futuros, revisão de acessibilidade e documentação.**

Critérios de aceite:

- [ ] Uma pessoa sem login lê o QR code de um local e envia um aviso com foto em até 60 segundos no celular.
- [ ] Dois gestores com o mesmo chamado aberto em dispositivos diferentes veem a mudança de status do outro em até 3 segundos, e uma edição conflitante é avisada.
- [ ] Login gov.br funciona em homologação e associa o usuário ao servidor cadastrado pelo CPF.
- [ ] Um técnico só vê as ações permitidas ao seu papel; um visitante nunca vê dados pessoais de outros solicitantes.
- [ ] Ativar um novo módulo exige apenas criar a pasta com o manifesto, sem alterar o core.
- [ ] Telas principais passam no axe e no Lighthouse com acessibilidade de pelo menos 95 e sem erros AA.
- [ ] Testes unitários nas regras de status, prazos e permissões, e testes end-to-end (Playwright) do fluxo público e do fluxo da equipe.
- [ ] Seed com dados de exemplo do câmpus (blocos, ambientes, categorias, alguns chamados) para demonstração.
- [ ] README em português com instalação, variáveis de ambiente, como pedir a integração gov.br, como imprimir as placas e como criar um novo módulo.

Antes de começar a programar, apresente um plano curto da fase 1 e liste as dúvidas que bloqueiam decisões. Para o resto, escolha a opção mais simples e registre a decisão em `docs/decisoes.md`.

---

Fontes consultadas em 19/12/2026: [Comunicação – Câmpus Senador Canedo](https://www.ifg.edu.br/senadorcanedo/comunicacao?showall=&start=3) · [Manual da marca IF (códigos de cor e fonte, reproduzidos pelo IFPR)](https://ifpr.edu.br/wp-content/uploads/2024/04/manual-marca-2024.pdf) · [Roteiro técnico do Login Único gov.br](https://acesso.gov.br/roteiro-tecnico/iniciarintegracao.html) · [Integração gov.br para gestores públicos](https://www.gov.br/governodigital/pt-br/identidade/identidade-digital-para-gestores-publicos)
