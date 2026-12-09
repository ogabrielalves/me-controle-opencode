<p align="center">
  <img src="me-controle/public/me-controle-logo.svg" alt="Logo do ME CONTROLE" width="120" />
</p>

<h1 align="center">ME CONTROLE 💸</h1>

<p align="center">
  Um app para anotar seus gastos e entradas sem dor de cabeça, pelo site ou direto no Telegram.
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-14-000000?logo=nextdotjs&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" />
  <img alt="Prisma" src="https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white" />
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss&logoColor=white" />
  <img alt="Python" src="https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white" />
  <img alt="Telegram" src="https://img.shields.io/badge/Telegram-bot-26A5E4?logo=telegram&logoColor=white" />
  <img alt="Groq" src="https://img.shields.io/badge/IA-Groq-F55036" />
  <img alt="Licença" src="https://img.shields.io/badge/licen%C3%A7a-PolyForm%20Noncommercial-orange" />
</p>

---

## 👋 O que é isso?

O ME CONTROLE é um controle financeiro pessoal. Você registra o que gastou e o que recebeu, o app organiza tudo por categoria e mês, e mostra para onde o seu dinheiro está indo. Dá para lançar pelo site ou mandando uma mensagem para o bot do Telegram, como "uber 15 reais".

Este repositório tem as duas partes, que conversam com o mesmo banco de dados:

| Pasta | O que é |
| --- | --- |
| [`me-controle/`](me-controle) | O site e a API (Next.js) |
| [`bot-telegram/`](bot-telegram) | O bot do Telegram (Python), que entende texto, foto e áudio |

## 📸 Como fica

Os dados abaixo são fictícios, gerados só para as imagens.

<p align="center">
  <img src="docs/screenshots/dashboard-claro.png" alt="Dashboard no tema claro" width="49%" />
  <img src="docs/screenshots/dashboard-escuro.png" alt="Dashboard no tema escuro" width="49%" />
</p>

<p align="center">
  <img src="docs/screenshots/relatorios.png" alt="Relatórios do ano" width="49%" />
  <img src="docs/screenshots/transacoes.png" alt="Extrato de transações" width="49%" />
</p>

<p align="center">
  <img src="docs/screenshots/recorrencias.png" alt="Recorrências" width="49%" />
  <img src="docs/screenshots/login.png" alt="Tela de login" width="49%" />
</p>

<p align="center">
  <img src="docs/screenshots/mobile-inicio.png" alt="Início no celular" width="24%" />
  <img src="docs/screenshots/mobile-extrato.png" alt="Extrato no celular" width="24%" />
</p>

## ✨ O que dá para fazer

**No site**

- Lançar gastos e entradas, com categoria e forma de pagamento (crédito, débito, pix ou dinheiro)
- Parcelar compras no crédito em até 48 vezes
- Criar recorrências semanais, mensais ou anuais, como aluguel e assinaturas
- Desfazer uma exclusão logo depois de apagar
- Guardar o seu salário e ver o saldo do mês
- Acompanhar relatórios com gráficos e mapa de calor dos gastos
- Usar tema claro ou escuro e instalar na tela inicial do celular
- Painel de administração para listar e remover usuários

**No Telegram**

- Registrar por texto: `uber 15 no crédito`, `almoço 32, uber 18, mercado 150`, `recebi salário 3000`
- Registrar por foto de comprovante ou por áudio
- Consultar (`quanto gastei de uber`), pedir resumo (`resumo do mês`), editar e apagar
- Vincular a conta do app com `/vincular 123456`

## 🧰 Tecnologias e requisitos

| Parte | O que usamos |
| --- | --- |
| Site | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Radix UI e Recharts |
| Banco | PostgreSQL (Neon, Supabase ou qualquer outro) com Prisma 6 |
| Login | Sessão por cookie assinado com `jose` e senhas com `bcryptjs` |
| Bot | Python 3.11, python-telegram-bot 22, psycopg2 |
| IA do bot | [Groq](https://console.groq.com/) (texto, imagem e áudio) |

**O que você precisa ter instalado**

- [Git](https://git-scm.com/)
- [Node.js](https://nodejs.org/) 20 ou mais novo e o npm que vem com ele
- Um banco PostgreSQL. Pode ser uma conta gratuita no [Neon](https://neon.tech/) ou um Postgres na sua máquina
- Só para o bot: [Python](https://www.python.org/) 3.11, um token do [@BotFather](https://t.me/BotFather) e uma chave da Groq

## 📥 Como clonar

```bash
git clone https://github.com/ogabrielalves/me-controle-opencode.git
cd me-controle-opencode
```

## 🔑 Chaves e variáveis de ambiente

Cada projeto tem o seu `.env.example`. Copie e preencha com os seus valores.

**Site** (`me-controle/`)

```bash
cd me-controle
cp .env.example .env.local
```

No Windows (PowerShell), use `Copy-Item .env.example .env.local`.

| Variável | Obrigatória | Para que serve |
| --- | --- | --- |
| `DATABASE_URL` | Sim | Endereço do seu banco PostgreSQL (Neon, Supabase, local, onde você preferir) |
| `AUTH_SECRET` | Sim | Segredo que assina a sessão de login, com pelo menos 32 caracteres |
| `NEXT_PUBLIC_TELEGRAM_BOT_NAME` | Só com Telegram | Nome de usuário do seu bot, sem o `@` |
| `TRUST_PROXY` | Não | Use `1` só se o app roda atrás de um proxy confiável que não seja a Vercel |

Para gerar um `AUTH_SECRET` bom:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

O Prisma lê apenas o arquivo `.env` (e não o `.env.local`). Ao rodar comandos do Prisma, deixe a `DATABASE_URL` também em um `.env`, ou passe a variável no próprio comando.

**Bot** (`bot-telegram/`)

```bash
cd bot-telegram
cp .env.example .env
```

| Variável | Para que serve | Onde conseguir |
| --- | --- | --- |
| `TELEGRAM_TOKEN` | Token do seu bot | Converse com o [@BotFather](https://t.me/BotFather) e use `/newbot` |
| `GROQ_API_KEY` | Chave da IA que entende as mensagens | Crie em [console.groq.com](https://console.groq.com/) |
| `DATABASE_URL` | Endereço do banco PostgreSQL | O mesmo valor do `DATABASE_URL` do site |

> ⚠️ Esses arquivos têm segredos de verdade. Eles já estão no `.gitignore`, mas nunca cole essas chaves em issues, prints ou mensagens.

## 🗄️ Preparando o banco

Com a `DATABASE_URL` configurada, crie as tabelas (rode isso antes de subir o bot, porque ele usa as mesmas tabelas):

```bash
cd me-controle
npm install
npx prisma db push
```

**Já tem um banco criado antes do controle de sessões?** Rode também:

```sql
ALTER TABLE users ADD COLUMN session_version integer NOT NULL DEFAULT 0;
```

## ▶️ Como rodar

**Site**

```bash
cd me-controle
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000), crie uma conta e pronto.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Sobe o servidor de desenvolvimento |
| `npm run dev:local` | Sobe o servidor sempre usando o banco local de teste (veja abaixo) |
| `npm run db:seed` | Cria usuários de teste no banco local |
| `npm run build` | Gera o `prisma generate` e o build de produção |
| `npm start` | Roda o build de produção |
| `npm run lint` | Confere o estilo do código |

**Bot**

```bash
cd bot-telegram
python -m venv venv
```

Ative o ambiente virtual e instale as dependências:

```bash
# Windows (PowerShell)
venv\Scripts\Activate.ps1

# Mac e Linux
source venv/bin/activate

pip install -r requirements.txt
python bot.py
```

Abra o seu bot no Telegram, mande `/start` e depois `/vincular` com o código gerado no site.

O bot funciona por polling, então **só pode existir uma cópia rodando por token**. Se você subir uma segunda cópia com o mesmo token, as duas brigam pelas mensagens e uma delas para de receber.

## 🔗 Ligando o site ao Telegram

1. Crie um bot no [@BotFather](https://t.me/BotFather) e guarde o token
2. Suba o bot usando o mesmo banco de dados do site
3. Coloque o nome do bot em `NEXT_PUBLIC_TELEGRAM_BOT_NAME`
4. No site, abra a tela de integrações e clique em gerar código
5. Mande para o bot: `/vincular 123456` (com o seu código)

O código vale por 10 minutos e só funciona uma vez.

## 🏗️ Como buildar e publicar

**Site**

```bash
cd me-controle
npm run build
npm start
```

Para publicar na Vercel:

1. Importe o repositório e defina a pasta raiz do projeto como `me-controle`
2. Cadastre as variáveis da tabela acima em *Settings > Environment Variables*, com um `AUTH_SECRET` novo, diferente do que você usa no computador
3. Rode o `npx prisma db push` uma vez apontando para o banco de produção
4. Faça o deploy

O `vercel.json` já define a região de São Paulo e alguns cabeçalhos de segurança. Não defina `TRUST_PROXY` na Vercel, ela já é reconhecida automaticamente.

**Bot**

Qualquer lugar que mantenha um programa Python rodando o tempo todo serve. A pasta já traz o `discloud.config` para a [Discloud](https://discloud.com/). Cadastre as três variáveis de ambiente no serviço, em vez de enviar o `.env`.

## 🧪 Testes e banco local (Windows)

**Testes do bot**

```bash
cd bot-telegram
pip install -r requirements-dev.txt
pytest
```

Os testes usam valores falsos e não chamam a Groq, o Telegram nem o banco de verdade.

**Banco local de teste**

Para desenvolver sem mexer em dados reais, dá para ter um Postgres só para testes. Precisa do PostgreSQL 17 instalado no caminho padrão do Windows.

```powershell
cd me-controle
powershell -File scripts\dev-db.ps1 start
```

Crie o arquivo `.env.development.local` com:

```
DATABASE_URL=postgresql://postgres@127.0.0.1:5433/mecontrole_dev
```

E então:

```powershell
$env:DATABASE_URL = "postgresql://postgres@127.0.0.1:5433/mecontrole_dev"
npx prisma db push
npm run db:seed
npm run dev:local
```

O seed cria `admin@local.test`, `user1@local.test` e `user2@local.test`, todos com a senha `Teste@12345`. Ele recusa rodar em qualquer banco que não seja local, e o `dev:local` também se recusa a subir se a URL não apontar para a sua própria máquina.

Para testar o bot contra esse banco, crie um segundo bot só para testes, defina `TELEGRAM_TOKEN_DEV` e rode `powershell -File run_local.ps1` dentro de `bot-telegram`. O script recusa rodar sem esse token ou se ele for igual ao de produção.

## 📁 Estrutura do projeto

```
me-controle/
  app/            páginas e rotas da API (app/api)
  components/     componentes de tela
  lib/            sessão, validação, banco e regras de negócio
  prisma/         schema do banco
  scripts/        banco local e seed de teste
  constants/      nomes e rótulos de categorias
bot-telegram/
  bot.py          conversa com o Telegram
  groqIA.py       conversa com a IA (texto, imagem e áudio)
  database.py     acesso ao banco
  validacao.py    regras que validam o que vem da IA
  tests/          testes automatizados
```

## 🔒 Segurança

**Site**

- O login usa um cookie `httpOnly` com sessão assinada, que pode ser revogada no logout e na troca de senha
- As rotas só aceitam o usuário que vem da sessão, nunca um id enviado pelo cliente
- Há limite de tentativas no login, no cadastro e na troca de senha
- Requisições que alteram dados passam por checagem de origem (CSRF)
- Valores, datas e textos são validados no servidor antes de gravar

**Bot**

- O que a IA responde nunca é tratado como confiável: categoria, valor, data, descrição e forma de pagamento são validados no código antes de gravar
- Na edição, só quatro campos podem mudar (descrição, valor, categoria e data)
- Quem ainda não vinculou a conta não consegue gastar a cota da IA
- O código de vínculo vale uma vez só, expira em 10 minutos e tem limite de tentativas

Achou alguma falha? Use a aba *Security* do repositório para avisar em particular, ou abra uma issue sem detalhes sensíveis.

---

## 📄 Licença

O código é aberto para ler, estudar, modificar e usar para fins **não comerciais**, sob a [PolyForm Noncommercial 1.0.0](LICENSE). Isso inclui uso pessoal, estudo, pesquisa e projetos sem fins lucrativos.

Vender o software, oferecê-lo como serviço pago ou usá-lo em um negócio exige uma licença à parte. Fale com o autor pelo GitHub.

Os logos de marcas em `me-controle/public/merchants/` pertencem aos seus donos e não estão cobertos por esta licença.

---

<p align="center">Feito com carinho 💚</p>
