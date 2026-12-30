# Portal da Gerência de Administração – IFG Câmpus Senador Canedo

Sistema web (funciona como aplicativo no celular) da Gerência de Administração (GEAD).
O primeiro módulo é **Manutenções**:

- Qualquer pessoa da comunidade **avisa um problema pelo QR code** fixado no local, sem login,
  em menos de um minuto, e recebe um **protocolo** (`MAN-2027-000123`) para acompanhar.
- A equipe recebe tudo numa **fila** (lista, quadro e mapa por local), faz a triagem, define
  prioridade e responsável, e atualiza o status. As mudanças aparecem **na hora** em todos os
  aparelhos.
- **Agenda** e **serviços preventivos** recorrentes, com ordens de serviço e checklist.
- **Solicitação de materiais** com análise e aprovação pela GEAD.
- **Painel** com indicadores e **relatórios** em CSV e PDF.
- **Contratos:** tipo, número, vigência, prazos de prorrogação, repactuação e reajuste,
  gestores, fiscais técnicos, administrativos e setoriais, com avisos 120, 90, 60, 30, 15 e 7
  dias antes de cada prazo.

Também tem a estrutura para os próximos módulos: Atas de registro de preços, Orçamento e
Almoxarifado. As decisões de projeto estão em [`docs/decisoes.md`](docs/decisoes.md).

---

## Sumário

1. [Experimentar no computador](#1-experimentar-no-computador)
2. [Publicar na internet (grátis)](#2-publicar-na-internet-grátis)
   - [Opção A: Vercel, sem cartão (recomendada)](#opção-a-vercel-sem-cartão-recomendada)
   - [Opção B: máquina virtual na Oracle Cloud + DuckDNS](#opção-b-máquina-virtual-na-oracle-cloud--duckdns)
3. [Primeiros passos depois de publicar](#3-primeiros-passos-depois-de-publicar)
4. [Imprimir as placas com QR code](#4-imprimir-as-placas-com-qr-code)
5. [Variáveis de configuração](#5-variáveis-de-configuração)
6. [Login gov.br (opcional)](#6-login-govbr-opcional)
7. [Cópias de segurança](#7-cópias-de-segurança)
8. [Como criar um módulo](#8-como-criar-um-módulo)
9. [Testes](#9-testes)
10. [Tecnologias](#10-tecnologias)

---

## 1. Experimentar no computador

Precisa de **Node.js 22** e **PostgreSQL 16** (ou Docker).

```bash
# 1. Banco de dados (se não tiver PostgreSQL instalado)
docker run -d --name ifg-db -p 5432:5432 -e POSTGRES_USER=ifg -e POSTGRES_PASSWORD=ifg -e POSTGRES_DB=ifg postgres:16-alpine

# 2. Configuração
cp .env.example .env
#   edite o .env: DATABASE_URL=postgresql://ifg:ifg@localhost:5432/ifg
#   APP_URL=http://localhost:3000
#   AUTH_SECRET e CPF_PEPPER: rode `openssl rand -base64 32` duas vezes e cole

# 3. Instalar, criar as tabelas e os dados de demonstração
npm install
npm run db:deploy
npm run db:seed

# 4. Rodar
npm run dev
```

Abra http://localhost:3000. Contas de demonstração (senha `ifg-demo-2027`):

| E-mail | Papel |
|---|---|
| admin@ifg.edu.br | Administrador do sistema e gestor |
| gestora@ifg.edu.br | Gestora da GEAD |
| tecnico@ifg.edu.br, tecnica@ifg.edu.br | Técnicos de manutenção |
| servidor@ifg.edu.br | Servidor (só acompanha os próprios avisos e pede material) |

Para ver o aviso público: http://localhost:3000/r/B-T-LAB1 (é o endereço do QR code do
Laboratório de Informática 1).

Sem MinIO, as fotos ficam na pasta `armazenamento/` do projeto.

---

## 2. Publicar na internet (grátis)

### Opção A: Vercel, sem cartão (recomendada)

Tudo fica numa conta só da **Vercel**, criada com a sua conta do GitHub, sem cartão de crédito:
o site, o banco de dados (Neon) e as fotos (Vercel Blob). O endereço fica parecido com
`https://ifg-manutencao.vercel.app`.

**Limites do plano grátis (Hobby):** uso não comercial, 1 milhão de requisições por mês, banco
de 0,5 GB no Neon. Sobra para a GEAD. Nesse modo as telas da equipe se atualizam sozinhas
**a cada 10 segundos** (em vez de na hora), e as ordens preventivas são geradas **uma vez por
dia**, às 6h.

#### A1. Criar a conta e importar o projeto

1. Entre em https://vercel.com/signup, escolha **Hobby** e clique em **Continue with GitHub**.
   Use a conta do GitHub onde está o repositório.
2. No painel, clique em **Add New… › Project**. Na lista, ache `ifg-manutencao` e clique em
   **Import**. Se o repositório não aparecer, clique em *Adjust GitHub App Permissions* e libere
   o acesso a ele.
3. A Vercel cria o projeto e mostra **Optional Integrations** (Prisma Postgres, Amazon S3).
   **Não adicione nenhuma** (o Amazon S3 pede conta na AWS com cartão). Clique em **Deploy**.
   **Esta primeira tentativa vai falhar**, porque ainda faltam o banco e as senhas. É esperado.
   Clique em **Continue to Dashboard** (ou abra o projeto pelo painel da Vercel).

#### A2. Cadastrar as senhas, o banco de dados e o espaço das fotos

**Senhas.** No projeto, abra **Settings › Environment Variables** e crie as três variáveis
abaixo, deixando marcados os ambientes *Production* e *Preview*. Para cada valor, abra
https://generate-secret.vercel.app/32 e copie o texto que aparece (atualize a página para gerar
outro):

| Nome (Key) | Valor (Value) |
|---|---|
| `AUTH_SECRET` | um texto gerado |
| `CPF_PEPPER` | outro texto gerado (**nunca troque depois de cadastrar pessoas**) |
| `CRON_SECRET` | outro texto gerado. **Guarde este:** é o código de instalação do passo A4 |

Use só letras, números e símbolos comuns nos valores, **sem acentos nem “ç”**: a Vercel envia o
`CRON_SECRET` num cabeçalho HTTP, que não aceita esses caracteres, e a publicação falha.

**Banco de dados.** Abra a aba **Storage › Create Database**, escolha **Neon** e clique em
**Continue**. Se o Neon não aparecer na lista, clique em *Browse Marketplace* e procure “Neon”.
Escolha o plano **Free**, a região mais próxima (de preferência São Paulo) e clique em
**Create**. Quando perguntar, conecte ao projeto `ifg-manutencao` (Production e Preview).
Use o Neon, e não o Prisma Postgres: o plano grátis do Prisma Postgres conta cada consulta ao
banco, e a atualização automática das telas da equipe passaria do limite mensal.

**Fotos.** De novo em **Storage › Create Database**, escolha **Blob** e clique em **Continue**.
Dê um nome (ex.: `fotos`), escolha acesso **Private** se perguntar, clique em **Create** e conecte
ao projeto.

A Vercel cria sozinha as variáveis `DATABASE_URL`, `DATABASE_URL_UNPOOLED` e
`BLOB_READ_WRITE_TOKEN`; não é preciso copiar nada.

**Região do servidor.** O arquivo `vercel.json` põe o servidor em São Paulo (`gru1`), junto do banco.
Se você criou o Neon em outra região, troque o valor de `regions` (ex.: `iad1` para US East): com o
servidor longe do banco, cada consulta atravessa o continente e as telas demoram a abrir.

#### A3. Publicar

Abra a aba **Deployments**, clique nos três pontos (**⋯**) da tentativa que falhou e em
**Redeploy**.
Em 2 a 4 minutos aparece **Ready**. A publicação cria as tabelas e os dados iniciais (papéis,
setores, categorias e prazos) sozinha.

O endereço do site está em **Settings › Domains** (ex.: `ifg-manutencao.vercel.app`). Dá para
trocar o nome ali mesmo, por outro `.vercel.app` livre, antes de imprimir as placas.

#### A4. Criar o administrador

Abra `https://SEU-ENDERECO.vercel.app/instalar`. Preencha o **código de instalação** (o valor
de `CRON_SECRET`), seu nome, e-mail e senha. Pronto: a página de instalação some e você entra
normalmente em **Acesso da equipe**. Faça isso logo depois de publicar.

Depois siga os [primeiros passos](#3-primeiros-passos-depois-de-publicar).

#### A5. Atualizar

Cada mudança enviada ao branch `main` do GitHub é publicada sozinha pela Vercel.

> Se um dia trocar o endereço do site, defina a variável `APP_URL` com o endereço novo e
> reimprima as placas com QR code.

### Opção B: máquina virtual na Oracle Cloud + DuckDNS

Nesta opção o sistema roda numa máquina virtual gratuita da Oracle (pede cartão de crédito só
para confirmar a identidade). Tem tempo real instantâneo e mais espaço. O sistema roda, com um endereço gratuito do DuckDNS
(por exemplo `ifg-gead.duckdns.org`) e HTTPS automático. Tudo sobe com um único comando.

> **Antes de começar:** use uma conta institucional (de preferência um e-mail do setor, não
> pessoal), para que outra pessoa da GEAD consiga assumir depois. Anote as senhas no cofre de
> senhas do setor.

#### B1. Criar o endereço no DuckDNS

1. Entre em https://www.duckdns.org com uma conta Google, GitHub ou Microsoft do setor.
2. Em **sub domain**, digite o nome desejado (ex.: `ifg-gead`) e clique em **add domain**.
3. Copie o **token** que aparece no alto da página. Ele vai no `.env` (`DUCKDNS_TOKEN`).

#### B2. Criar a máquina virtual na Oracle Cloud

1. Crie a conta em https://www.oracle.com/cloud/free/. Ela pede cartão de crédito só para
   confirmar identidade; os recursos **Always Free** não são cobrados.
   Escolha a **região de São Paulo** (Brazil East) como região principal: os recursos gratuitos
   só existem na região principal e ela não pode ser trocada depois.
2. No painel, vá em **Compute › Instances › Create instance**:
   - **Image:** Canonical Ubuntu 24.04.
   - **Shape:** *Ampere* › `VM.Standard.A1.Flex` com **2 OCPUs e 12 GB** de memória (é o limite
     gratuito atual da Oracle).
   - **Networking:** deixe criar uma rede nova, com **endereço IP público**.
   - **SSH keys:** baixe a chave privada (guarde bem).
   - **Boot volume:** 50 GB é suficiente (o gratuito vai até 200 GB no total).
   - Se aparecer “Out of host capacity”, tente outro *availability domain* ou de novo mais tarde.
3. Abra as portas 80 e 443: na página da instância, clique na **Subnet › Security List ›
   Add Ingress Rules** e crie duas regras com *Source CIDR* `0.0.0.0/0`, protocolo TCP,
   portas `80` e `443`.
4. Anote o **IP público** da instância.

> A Oracle pode desligar instâncias gratuitas que ficam praticamente paradas por 7 dias.
> Com o sistema em uso isso não acontece; se acontecer, basta ligar de novo pelo painel (os
> dados ficam no disco).

#### B3. Preparar a máquina

No seu computador, conecte por SSH (troque o caminho da chave e o IP):

```bash
ssh -i ~/Downloads/chave-oracle.key ubuntu@IP_PUBLICO
```

Já dentro da máquina:

```bash
# Libera as portas no firewall do Ubuntu (a imagem da Oracle vem fechada)
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save

# Instala o Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
exit
```

Conecte de novo por SSH (para o grupo `docker` valer) e baixe o sistema:

```bash
git clone https://github.com/cleberzoe/ifg-manutencao.git
cd ifg-manutencao
cp .env.example .env
nano .env
```

No `.env`, preencha pelo menos:

| Variável | O que colocar |
|---|---|
| `DOMINIO` | `ifg-gead.duckdns.org` (o seu subdomínio) |
| `APP_URL` | `https://ifg-gead.duckdns.org` |
| `DUCKDNS_SUBDOMINIO` | `ifg-gead` |
| `DUCKDNS_TOKEN` | o token copiado no DuckDNS |
| `POSTGRES_PASSWORD` | uma senha forte (`openssl rand -hex 24`) |
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `CPF_PEPPER` | `openssl rand -base64 32` (**nunca troque depois de cadastrar pessoas**) |
| `S3_SECRET_KEY` | uma senha forte (`openssl rand -hex 24`) |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | rode `docker run --rm node:22-alpine npx -y web-push generate-vapid-keys` |
| `VAPID_SUBJECT` | `https://ifg-gead.duckdns.org` |

#### B4. Subir o sistema

```bash
docker compose --profile duckdns up -d --build
```

A primeira vez demora alguns minutos (compila o sistema). Depois:

- O contêiner `duckdns` aponta o subdomínio para o IP da máquina e repete a cada 5 minutos.
- O `migrar` cria as tabelas e os dados iniciais (papéis, setores, categorias e prazos).
- O `proxy` (Caddy) obtém o certificado HTTPS do Let's Encrypt sozinho.

Acompanhe com `docker compose logs -f app proxy`. Em 1 a 2 minutos o endereço
`https://ifg-gead.duckdns.org` deve abrir.

#### B5. Criar o primeiro administrador

```bash
docker compose run --rm migrar npm run criar-admin -- "Nome Completo" email@ifg.edu.br
```

O comando mostra uma **senha provisória**. Entre com ela; o sistema pede para criar uma senha
nova no primeiro acesso.

#### B6. Atualizar para uma versão nova

```bash
cd ifg-manutencao
git pull
docker compose --profile duckdns up -d --build
```

As migrations do banco são aplicadas sozinhas.

---

## 3. Primeiros passos depois de publicar

Com a conta de administrador:

1. **Administração › Setores:** confira os setores (já vêm GEAD, CMAN, GE, GEPEX e DG).
2. **Administração › Locais:** cadastre os blocos, pavimentos e ambientes. Cada ambiente ganha
   um código curto (ex.: `B-T-LAB1`), que vai no QR code. Para blocos ou pavimentos parecidos,
   use **Duplicar** na linha do local: a cópia pode levar junto tudo que fica dentro, com códigos
   novos (copiar `B-T` como `B-1` transforma `B-T-LAB1` em `B-1-LAB1`). A lista começa só com os
   blocos: clique na seta ao lado do nome para ver o que fica dentro, ou use **Expandir tudo** e
   **Recolher tudo**. O navegador lembra o que ficou aberto.
3. **Administração › Pessoas e papéis:** cadastre os servidores que vão usar o sistema e
   marque os papéis (Técnico de manutenção, Gestor da GEAD, Leitor). O sistema gera uma senha
   provisória para entregar à pessoa.
4. **Manutenções › Categorias e prazos:** ajuste os tipos de problema e os prazos de atendimento.
5. **Manutenções › QR codes e placas:** imprima as placas (veja abaixo).
6. **Administração › Fornecedores:** cadastre as terceirizadas, se houver.
7. **Contratos:** dê a você mesmo o papel **Gestão de contratos** em Pessoas e papéis. Depois,
   em **Contratos › Novo contrato**, informe tipo, número, empresa, vigência e valores. Ao salvar,
   o sistema já cria os prazos de prorrogação (no fim da vigência) e de repactuação ou reajuste
   (no aniversário da data-base). Na página do contrato, designe gestores e fiscais: quem tem
   conta no sistema passa a ver os contratos e recebe os avisos de prazo. Ao registrar uma
   prorrogação como concluída, informe a nova data: a vigência é atualizada e a próxima
   prorrogação já fica prevista.
8. **Contratos › Configurar fiscalização:** confira o limite do art. 75, II, da Lei 14.133
   (R$ 65.492,11 em 2026, muda todo ano) e cadastre os CNPJs do IFG aceitos como tomador nas
   notas. Na página de cada contrato, cadastre os **itens** e os **empenhos**.
9. **Fiscalização do mês:** na página do contrato, gestores e fiscais designados abrem o mês de
   referência. Em **Enviar notas**, escolha um ou vários arquivos: o XML (NF-e ou NFS-e do padrão
   nacional) é lido sem IA; PDF e foto são lidos pela IA, se ela estiver ligada, ou abrem ao lado
   do formulário para digitar. Também dá para digitar a nota do zero. O sistema confere CNPJ do emitente e do tomador, soma dos
   itens, competência, chave da NF-e e nota repetida, calcula glosas (em reais ou percentual),
   o valor líquido e os prazos de liquidação e pagamento da IN 77/2022 em dias úteis. O fiscal
   confere cada nota e avança as etapas. O recebimento definitivo só pode ser registrado pelo
   gestor designado no contrato. Quem não está designado só vê a fiscalização se tiver o papel
   **Gestão de contratos**.
10. **Lista de Verificação:** na fiscalização, **Responder a Lista de Verificação**. Envie os
   documentos do mês (certidões, SICAF, guias de FGTS e INSS, folha, comprovantes). Com a IA ligada,
   cada documento é conferido ao ser enviado e os itens ganham uma sugestão (conforme, não conforme
   ou não se aplica) com o arquivo, a página e o trecho de onde ela veio; sem fonte, o item fica “a
   verificar”. O fiscal marca a resposta final de cada item; “não conforme” pede observação. Os
   itens vêm do modelo de Lista que vale para o contrato (há variações para dedicação exclusiva e
   fornecimento) e podem ser editados em **Modelos de documentos**.
11. **Minhas pendências:** cada gestor ou fiscal vê no painel e em **Contratos › Minhas
   pendências** o que está esperando por ele: notas a conferir, Lista de Verificação, o seu termo
   provisório, o definitivo (gestor) e notas a lançar no Contratos.gov.br. O sistema também avisa
   (sino e notificação no celular) quando as notas são conferidas, quando o provisório é assinado e
   quando o definitivo é assinado.
12. **Documentos do mês:** depois de “Notas conferidas”, use **Gerar documentos do mês** na
   fiscalização. O sistema preenche a Lista de Verificação, o Relatório e o **Termo de
   Recebimento Provisório de cada fiscal** (cada um gera e aprova o seu) com os dados do contrato
   e das notas conferidas. Na revisão, escreva os textos (resumo, ocorrências, conclusão) ou peça
   uma sugestão à IA, confira os avisos e aprove. Baixe em Word, use **Imprimir ou salvar em PDF**
   ou **Copiar para o SUAP** e cole no documento eletrônico do SUAP com Ctrl+V. Com os provisórios
   aprovados, avance para “Recebimento provisório assinado”: só então o **gestor do contrato**
   gera e aprova o **Termo de Recebimento Definitivo**.

### Atualizar o guia do Contratos.gov.br

Cada nota conferida tem o link **Guia para lançar no Contratos.gov.br**: uma página para deixar
aberta ao lado do site do governo, com o caminho até o Instrumento de cobrança e, aba por aba, o
valor exato de cada campo (datas em dd/mm/aaaa, valores com vírgula e sem “R$”) com botão de
copiar. No fim, **Copiar tudo** gera um resumo para conferência e **Marcar como lançada** registra
a data. O sistema não preenche o site do governo: quem lança é o fiscal.

Quando o Contratos.gov.br mudar, a gestão de contratos ajusta em **Contratos › Guia do
Contratos.gov.br**, sem programador: nomes das abas e dos campos, ordem, textos de ajuda, alertas,
caminho de acesso e link do manual. Em “Valor mostrado”, escolha de onde vem o valor de cada campo
(número da nota, glosa, empenhos, prazo de pagamento…). Cada gravação cria uma versão nova, com a
data em que foi conferida.

### Enviar e marcar modelos de documentos

Em **Contratos › Modelos de documentos** (papel Gestão de contratos) ficam os modelos em Word.
O sistema já vem com um modelo padrão de cada tipo. Para usar os modelos da GEAD:

1. Escolha o tipo (Lista de Verificação, termos, relatório ou um tipo novo), dê um nome e diga
   para quais contratos ele vale: todos, um tipo de contrato ou um contrato. Vale sempre o mais
   específico.
2. Envie o `.docx`. Há dois jeitos:
   - **Modelo com marcadores:** escreva no Word os campos entre chaves duplas, como
     `{{contrato_numero}}` ou `{{mes_referencia}}`. A lista completa, com exemplos, está no fim
     da tela. Para a tabela de notas, ponha `{{#notas}}` no começo e `{{/notas}}` no fim de uma
     linha da tabela. Marcadores com nome errado aparecem em amarelo.
   - **Documento real de um mês anterior:** envie como está. Na página do modelo, clique em
     **Sugerir trechos com IA** (ou **Indicar trecho à mão**), confira cada trecho e o campo,
     marque os que devem virar marcador e grave. O sistema cria uma nova versão com os
     marcadores, mantendo tabelas, cabeçalho e rodapé, e guarda os textos originais para avisar
     se algum deles aparecer num documento gerado.
3. Para mudar um modelo, envie uma nova versão. Documentos já gerados continuam com a versão que
   usaram.
4. Nos modelos de **Lista de Verificação**, a seção **Itens a verificar** define as perguntas, o
   documento esperado e se o item é obrigatório. Cada mês copia os itens quando a lista é aberta.

Peça para a equipe abrir o endereço no celular, usar “Adicionar à tela inicial” (ou
“Instalar app”) no menu do navegador e ativar as notificações na página de **Notificações** (sino).

---

## 4. Imprimir as placas com QR code

1. Vá em **Manutenções › QR codes e placas**.
2. Marque os locais (ou um bloco inteiro) e escolha o tamanho:
   **A6** (cabe em porta), **A5** (corredores e áreas externas) ou **A4** (folha inteira; murais,
   portarias e lugares vistos de longe). Cada local ocupa uma página.
3. Clique em **Gerar PDF dos marcados** e imprima em **tamanho real** (sem “ajustar à página”).
   Papel mais grosso (180 g) ou plastificação aumentam a durabilidade.
4. Fixe a placa na altura dos olhos, perto da porta ou do equipamento.
5. Para áreas abertas, use a **placa genérica** (botões no alto da página): a pessoa escolhe
   o local no formulário.

Cada placa traz o endereço escrito por extenso, para quem não consegue ler QR code. A tela mostra
quantas vezes cada QR code foi lido e quando foi impresso pela última vez. Se o endereço do
sistema mudar (`APP_URL`), reimprima as placas.

---

## 5. Variáveis de configuração

Todas estão comentadas em [`.env.example`](.env.example). Resumo:

| Variável | Obrigatória | Para que serve |
|---|---|---|
| `DATABASE_URL` | sim (fora do Docker) | Conexão com o PostgreSQL |
| `APP_URL` | sim | Endereço público, usado nos QR codes e links |
| `AUTH_SECRET` | sim | Assina as sessões |
| `CPF_PEPPER` | sim | Chave que protege os CPFs guardados |
| `AUTH_LOCAL_LOGIN` | não (padrão `true`) | Login com e-mail e senha |
| `GOVBR_ISSUER`, `GOVBR_CLIENT_ID`, `GOVBR_CLIENT_SECRET` | não | Login gov.br, depois de aprovado |
| `SMTP_USUARIO`, `SMTP_SENHA` | não | Conta que envia o link de redefinição de senha. Sem elas, só o administrador redefine |
| `SMTP_HOST`, `SMTP_PORT`, `EMAIL_REMETENTE` | não | Só para provedor diferente do Gmail (padrão `smtp.gmail.com`, porta 465) |
| `S3_*` | não | Armazenamento das fotos (MinIO/S3). Sem isso, usa o disco |
| `VAPID_*` | não | Notificações no navegador |
| `DOMINIO`, `DUCKDNS_*`, `POSTGRES_PASSWORD` | só no Docker Compose | Endereço, DNS e senha do banco |
| `CRON_SECRET` | só na Vercel | Protege a tarefa diária e serve de código de instalação |
| `BLOB_READ_WRITE_TOKEN` | criada pela Vercel | Fotos no Vercel Blob (privado) |
| `DATABASE_URL_UNPOOLED` | criada pela Vercel | Conexão direta usada nas migrations |
| `TEMPO_REAL` | não | `sse` (na hora) ou `consulta` (a cada 10 s). Padrão: `consulta` na Vercel, `sse` no resto |
| `SUAP_TOKEN` ou `SUAP_USUARIO` e `SUAP_SENHA` | não | Liga a busca de servidores do SUAP no cadastro de pessoas |
| `SUAP_CAMPUS`, `SUAP_URL` | não | Sigla do câmpus já marcado na busca (padrão: Senador Canedo) e endereço do SUAP |
| `ANTHROPIC_API_KEY` | não | Liga a leitura de notas em PDF e foto pela IA (Claude). Sem ela, tudo funciona à mão |
| `IA_MODELO`, `IA_MODELO_SIMPLES` | não | Modelos da IA. Padrão: `claude-sonnet-5-5` e `claude-haiku-5-5` |

### Ligar o envio de e-mails

O “Esqueci minha senha” manda um link para o e-mail cadastrado da pessoa. Para isso o sistema
precisa de uma conta de e-mail. Com o Gmail é grátis e não pede cartão:

1. Use uma conta do Gmail **só do setor** (ex.: uma conta nova da GEAD), porque o endereço dela
   aparece como remetente.
2. Ative a **verificação em duas etapas** em https://myaccount.google.com/security.
3. Abra https://myaccount.google.com/apppasswords, crie uma senha de app chamada “Portal GEAD” e
   copie as 16 letras. A opção pode não aparecer em contas de trabalho ou de escola.
4. Na Vercel, em **Settings › Environment Variables**, crie `SMTP_USUARIO` (o endereço do Gmail)
   e `SMTP_SENHA` (a senha de app). No servidor próprio, ponha no `.env`. Publique de novo.
5. Teste em **Acesso da equipe › Esqueci minha senha**. Se não chegar, veja o spam e os registros
   (*Logs*) da Vercel, procurando por `[email]`.

Trocar a senha da conta do Google cancela as senhas de app: crie outra e atualize `SMTP_SENHA`.
Para usar o e-mail institucional, peça à TI o servidor SMTP e preencha também `SMTP_HOST` e
`SMTP_PORT` (465 ou 587; a Vercel bloqueia a porta 25).

### Trazer os servidores do SUAP

Em **Pessoas e papéis › Cadastrar pessoa**, a busca preenche nome, SIAPE, e-mail, cargo, câmpus e, quando
a sigla bate, o setor. O Câmpus Senador Canedo já vem marcado. A lista chega pela **extensão do Chrome**
(pasta [`extensao/`](extensao/)), que usa o SUAP já aberto, com o seu login, sem ver nem guardar senha.

**Instalar (uma vez, em cada computador):**

1. Baixe a pasta `extensao/` e guarde num lugar fixo. Se ela for apagada, a extensão para.
2. No Chrome, abra `chrome://extensions`, ligue o **Modo do desenvolvedor** e clique em **Carregar sem
   compactação**. Escolha a pasta.
3. No ícone de quebra-cabeça da barra, fixe a extensão **Portal GEAD: servidores do SUAP**.

**Usar:**

1. Entre no SUAP e no portal (como administrador), no mesmo Chrome.
2. Clique na extensão e em **Trazer Câmpus Senador Canedo**. O portal abre com a lista.
3. Para outro câmpus ou a Reitoria: no SUAP, abra **Gestão de Pessoas › Servidores**, escolha em
   **Campus**, clique em **Filtrar** e use **Trazer o câmpus filtrado no SUAP**.

A lista fica guardada no portal até ser trazida de novo. Repita quando entrar ou sair alguém. Se o endereço
do portal mudar, atualize `extensao/config.js` e `extensao/manifest.json`.

**Alternativa sem extensão.** Com uma credencial de serviço da API do SUAP, fornecida pela TI do IFG, em
`SUAP_TOKEN` (ou `SUAP_USUARIO` e `SUAP_SENHA`), o portal busca a lista sozinho e a renova a cada 24 horas.
A credencial precisa ler `/api/v2/rh/servidores/` e `/api/v2/rh/unidades-organizacionais/`, e a TI precisa
liberar o portal na proteção contra robôs do SUAP. Não use a sua senha pessoal.

### Ligar a leitura de notas por IA

1. Crie uma conta no [Console da Anthropic](https://platform.claude.com), cadastre a forma de
   pagamento da instituição e gere uma chave em **API keys**.
2. Na Vercel, em **Settings › Environment Variables**, crie `ANTHROPIC_API_KEY` com a chave
   (no servidor próprio, ponha no `.env`). Publique de novo.
3. Em **Contratos › Configurar fiscalização**, defina o **limite mensal da IA, em tokens**. Uma
   nota de uma página usa cerca de 5 mil tokens; 2.000.000 por mês dão umas 400 notas. A mesma
   tela mostra o consumo do mês por uso (leitura de notas, Lista de Verificação, marcação de
   modelos, textos dos documentos), o histórico dos últimos meses e o custo estimado.
4. Quem usa a IA precisa da permissão “Usar a IA” (já vem no papel de fiscal). Sem a chave ou sem
   a permissão, tudo funciona à mão.

A IA só transcreve os campos. Somas, glosas, líquido e prazos são sempre calculados pelo sistema,
e a nota só vale depois que o fiscal confere e confirma.

---

## 6. Login gov.br (opcional)

Hoje o sistema usa **login local** (e-mail e senha). O login gov.br já está programado e liga
sozinho quando as credenciais forem configuradas. Para pedir:

1. A integração com o Login Único é solicitada pelo órgão (normalmente pela equipe de TI da
   Reitoria/DTI do IFG), não por pessoa física. Orientações para gestores:
   https://www.gov.br/governodigital/pt-br/identidade/identidade-digital-para-gestores-publicos
2. Informe na solicitação:
   - **URL de retorno (redirect URI):** `https://SEU_DOMINIO/api/auth/callback/govbr`
   - **URL de saída (logout):** `https://SEU_DOMINIO/`
   - **Escopos:** `openid email profile govbr_confiabilidades_idtoken`
3. O gov.br libera primeiro o ambiente de **homologação**. Coloque no `.env`:
   `GOVBR_ISSUER=https://sso.staging.acesso.gov.br/`, `GOVBR_CLIENT_ID` e `GOVBR_CLIENT_SECRET`.
   Reinicie com `docker compose up -d`.
4. Depois de aprovado em produção, troque para `GOVBR_ISSUER=https://sso.acesso.gov.br/`.

Com gov.br, os papéis da equipe exigem conta **prata ou ouro**; o login local continua
disponível enquanto `AUTH_LOCAL_LOGIN=true`.

---

## 7. Cópias de segurança

**Na Vercel (opção A):** o Neon permite voltar o banco a um momento das últimas horas
(*Storage › Neon › Open in Neon › Restore*). Para ter uma cópia própria, rode no seu computador
`pg_dump "VALOR_DE_DATABASE_URL_UNPOOLED" -Fc > backup.dump` (o valor fica em
*Settings › Environment Variables*).

**No Docker (opção B):** o banco e as fotos ficam em volumes do Docker. Para copiar o banco:

```bash
docker compose exec db pg_dump -U ifg -Fc ifg > backup-$(date +%F).dump
```

Para agendar todo dia às 2h, rode `crontab -e` e acrescente:

```
0 2 * * * cd /home/ubuntu/ifg-manutencao && docker compose exec -T db pg_dump -U ifg -Fc ifg > /home/ubuntu/backup-$(date +\%u).dump
```

(guarda os últimos 7 dias). Copie os arquivos para fora da máquina de vez em quando, por exemplo
para o Drive institucional. Para restaurar:
`docker compose exec -T db pg_restore -U ifg -d ifg --clean < backup.dump`.

---

## 8. Como criar um módulo

Cada módulo é uma pasta em `src/modules/<id>/`. O núcleo não precisa ser alterado.

1. Crie `src/modules/<id>/module.ts`:

   ```ts
   import { FileSignature } from "lucide-react";
   import { definirModulo } from "@/core/modules/types";

   export default definirModulo({
     id: "atas",
     nome: "Atas de registro de preços",
     descricao: "Atas vigentes, itens e saldos.",
     icone: FileSignature,
     ativoPorPadrao: false,
     rotaBase: "/painel/atas",
     menu: [{ rotulo: "Atas", href: "/painel/atas", icone: FileSignature, permissao: "atas.ata.ver" }],
     permissoes: [{ codigo: "atas.ata.ver", descricao: "Consultar atas e saldos" }],
     papeis: [{ codigo: "gestor", nome: "Gestor de atas", descricao: "…", permissoes: ["atas.*"] }],
     // opcional: cartoesPainel: async ({ usuarioId, temPermissao }) => [...]
   });
   ```

2. Crie as telas em `src/app/painel/<id>/` e proteja cada página e ação com
   `await exigirPermissao("<id>.recurso.acao")`.
3. Tabelas novas vão em `prisma/schema.prisma` com o prefixo do módulo
   (`@@map("ata_...")`). Gere a migration com `npx prisma migrate dev --name <nome>`.
4. Rode `npm run dev`: o registro de módulos é atualizado sozinho, o menu aparece e os papéis
   são criados no banco. Ative o módulo em **Administração › Módulos**.

Atas, Orçamento e Almoxarifado já têm a pasta com o manifesto marcado como
`emBreve: true`: basta tirar essa marca quando houver telas.

---

## 9. Testes

```bash
npm run typecheck     # tipos
npm test              # testes unitários (Vitest)
npm run test:e2e      # ponta a ponta com Playwright + verificação de acessibilidade (axe)
```

Os testes de ponta a ponta precisam do banco com `npm run db:seed` e sobem o servidor de
desenvolvimento se ele não estiver no ar. Cobrem: o aviso pelo QR code no celular até o
acompanhamento pelo protocolo, login, a triagem com atualização em tempo real em outro
aparelho, e a ausência de violações WCAG 2.2 AA em 22 telas, nos temas claro e escuro.

Para medir com o Lighthouse: `npm run build && npm start` e
`npx lighthouse http://localhost:3000/avisar --view`.

---

## 10. Tecnologias

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Prisma 7 + PostgreSQL 16 · Auth.js ·
MinIO (S3) · Server-Sent Events + LISTEN/NOTIFY · PWA com Web Push · pdf-lib · Docker Compose +
Caddy. Fonte Figtree servida pelo próprio site (Open Sans continua nos PDFs). Barra do Governo Federal e VLibras incluídas.

**Aparência:** o botão de paleta no topo troca entre o visual **IFG** (padrão) e o **Liquid Glass**,
com tema claro, escuro ou automático. A escolha fica guardada no navegador de cada pessoa. As cores
estão em `src/ui/tokens.css` e os efeitos em `src/ui/visual.css`.

As marcas oficiais do IFG ainda são provisórias: veja [`public/marca/LEIAME.md`](public/marca/LEIAME.md).
