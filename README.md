# Analisador Lotofácil Pro (`LOTOPRO v2.4`)

Plataforma web full-stack para **análise estatística**, **fechamentos combinatórios de dezenas**, **geração inteligente de palpites** e **exportação de cartelas em CSV e PDF** para a Lotofácil.

![Prévia do Analisador Lotofácil Pro](./docs/preview.png)

> **Aviso importante (18+):** Este projeto tem finalidade estritamente informativa, educacional e de estudo matemático/combinatório. Não possui vínculo com a Caixa Econômica Federal e **não realiza nem intermedia apostas com dinheiro real**. Em conformidade com o ECA Digital e as normas aplicáveis a prognósticos lotéricos, o conteúdo é destinado apenas a maiores de 18 anos.

---

## Sumário

- [Visão Geral](#visão-geral)
- [Funcionalidades](#funcionalidades)
  - [1. Sincronização de Resultados e Cabeçalho](#1-sincronização-de-resultados-e-cabeçalho)
  - [2. Estatísticas & Gráficos](#2-estatísticas--gráficos)
  - [3. Fechamento de Dezenas](#3-fechamento-de-dezenas)
  - [4. Sugestão com IA Estatística](#4-sugestão-com-ia-estatística)
  - [5. Histórico de Concursos](#5-histórico-de-concursos)
  - [6. Exportação de Jogos (CSV e PDF)](#6-exportação-de-jogos-csv-e-pdf)
- [Capturas de Tela](#capturas-de-tela)
- [Tecnologias Utilizadas](#tecnologias-utilizadas)
- [Estrutura do Projeto](#estrutura-do-projeto)
- [API do Servidor](#api-do-servidor)
- [Como Executar Localmente](#como-executar-localmente)
- [Variáveis de Ambiente](#variáveis-de-ambiente)
- [Scripts Disponíveis](#scripts-disponíveis)

---

## Visão Geral

O **Analisador Lotofácil Pro** combina um backend **Node.js + Express** (com Vite integrado em desenvolvimento) e uma interface **React + TypeScript + Tailwind CSS** em tema escuro. Ao abrir a aplicação, os últimos concursos são carregados automaticamente para alimentar os indicadores, gráficos, fechamentos e gerador de palpites — com fallback local automático caso a API externa esteja indisponível.

---

## Funcionalidades

### 1. Sincronização de Resultados e Cabeçalho

- **Busca automática em tempo real:** consulta até os **100 últimos concursos** pela API pública `loteriascaixa-api.herokuapp.com/api/lotofacil` por meio do endpoint interno `GET /api/lotofacil/results`.
- **Fallback offline automático:** caso a API externa falhe ou fique indisponível, o servidor retorna automaticamente uma base local pré-carregada com **30 concursos** (`src/data/lotofacilHistory.ts`, concursos `3121` a `3150`).
- **Indicador de status e sincronização manual:** mostra no cabeçalho se os dados estão em tempo real ou em modo offline, com botão **SINCRONIZAR** para recarregar sob demanda.
- **Banner do último sorteio:** destaca o número do concurso mais recente, a data formatada (`DD/MM/AAAA`), as 15 dezenas ordenadas (com destaque visual para **números primos**: `02, 03, 05, 07, 11, 13, 17, 19, 23`) e o resultado de premiação (**Premiado** com quantidade de ganhadores e rateio de 15 pontos, ou **Acumulou** com valor estimado).
- **Conformidade 18+ e apoio:** inclui banner e rodapé de aviso de versão de teste / ECA Digital e botão **Apoiar Projeto** (link externo).

### 2. Estatísticas & Gráficos

Painel analítico calculado dinamicamente sobre todos os concursos carregados (`src/utils/stats.ts`):

- **Dezenas Mais Frequentes:** ranking das 5 dezenas com maior número de aparições.
- **Dezenas Mais Atrasadas:** ranking das 5 dezenas há mais concursos consecutivos sem sair.
- **Equilíbrio Histórico Ótimo:** cartão de referência com as faixas clássicas mais frequentes da Lotofácil (`8 Ímpares / 7 Pares`, soma entre `180 e 220`, `5 ou 6` números primos).
- **Mapa de Temperatura do Volante (01 a 25):** grade das 25 dezenas classificadas como:
  - **Quente** (7 maiores frequências, destaque em laranja);
  - **Normal** (faixa intermediária);
  - **Frio** (7 menores frequências, destaque em ciano).
  Cada card exibe o percentual de aparição, total de sorteios e um selo de atraso (`+N`) quando a dezena não saiu no último concurso.
- **Ocorrências Históricas por Dezena:** gráfico de barras interativo (Recharts) colorido conforme a classificação térmica da dezena.
- **Evolução e Oscilação da Soma:** gráfico de linha mostrando a soma das 15 dezenas nos **últimos 20 concursos**.
- **Distribuição de Paridade:** barras proporcionais com as 4 combinações de ímpares/pares mais recorrentes.
- **Distribuição de Números Primos:** contagem de concursos agrupados pela quantidade de dezenas primas sorteadas.

### 3. Fechamento de Dezenas

Motor de desdobramento combinatório (`src/utils/wheeling.ts`) com **5 modelos prontos**:

| Modelo | Dezenas Selecionadas | Garantia | Condição | Quantidade de Jogos |
| :--- | :---: | :---: | :---: | :---: |
| 16 Dezenas (14 se 15) | 16 | 14 pontos | Acertar 15 entre as 16 | 16 jogos |
| 17 Dezenas (14 se 15) | 17 | 14 pontos | Acertar 15 entre as 17 | 24 jogos |
| 18 Dezenas (14 se 15) | 18 | 14 pontos | Acertar 15 entre as 18 | 48 jogos |
| 18 Dezenas (13 se 15) — Econômico | 18 | 13 pontos | Acertar 15 entre as 18 | 12 jogos |
| 20 Dezenas (13 se 15) — Super Reduzido | 20 | 13 pontos | Acertar 15 entre as 20 | 24 jogos |

- **Como o desdobramento funciona:**
  - Para o modelo de **16 dezenas**, gera as 16 combinações completas removendo uma dezena diferente por jogo.
  - Para os modelos de **17, 18 e 20 dezenas**, combina amostragem sistemática por saltos (*strides*) com complementação aleatória, pontua cada candidato conforme os filtros clássicos (paridade 7/8 ou 8/7, 5 ou 6 primos e soma entre 180 e 220) e seleciona iterativamente os jogos que maximizam o equilíbrio de cobertura entre todas as dezenas escolhidas.
- **Volante interativo 5×5 (01 a 25):** seleção manual com contador (`selecionadas / necessárias`); ao marcar uma nova dezena além do limite, substitui automaticamente a primeira escolhida.
- **Atalhos de preenchimento:** botões **Quentes**, **Frios**, **Aleatório** e **Limpar**.
- **Análise individual de cada jogo:** cada cartão gerado exibe suas 15 dezenas e selos de **paridade**, **primos** e **soma**, diferenciando visualmente valores dentro ou fora das faixas ideais.

### 4. Sugestão com IA Estatística

Gerador configurável de palpites com relatório explicativo:

- **Matriz de Dezenas:** escolha entre **Todas as 25 Dezenas** ou **Minhas Dezenas do Volante** (aproveita a seleção ativa na aba de Fechamentos; se houver menos de 15 dezenas marcadas, completa automaticamente o conjunto).
- **Foco Estatístico:**
  - **Equilibrado (Recomendado):** busca 7 a 9 ímpares e soma entre 170 e 220;
  - **Tendência de Pares:** prioriza cartões com pelo menos 8 dezenas pares (soma 165–215);
  - **Tendência de Ímpares:** prioriza cartões com pelo menos 8 dezenas ímpares (soma 175–225).
- **Quantidade de Palpites:** `2`, `4`, `6` ou `8` combinações.
- **Relatório e cards de sugestão:** exibe um resumo estratégico para o próximo concurso e cards individuais com as 15 dezenas (primos destacados), soma, primos, paridade e justificativa.
- **Integração com o volante:** cada sugestão possui o botão **Usar no Volante**, que carrega as 15 dezenas diretamente na aba **Fechamento de Dezenas**.
- **Integração Gemini no backend:** enquanto o botão da interface executa o simulador probabilístico local no navegador (com barra de progresso de 10 segundos), o servidor também expõe a rota `POST /api/lotofacil/suggest-ai` usando o SDK `@google/genai` com saída JSON estruturada e fallback estatístico local automático.

### 5. Histórico de Concursos

Tabela completa em ordem cronológica reversa com todos os concursos carregados, exibindo:

- Número do concurso e data (`DD/MM/AAAA`);
- As 15 dezenas sorteadas (com destaque para números primos);
- Soma total, proporção de ímpares/pares e quantidade de primos;
- Rateio e número de ganhadores de 15 pontos (ou aviso de valor acumulado).

### 6. Exportação de Jogos (CSV e PDF)

Disponível tanto para os jogos gerados em **Fechamento de Dezenas** quanto para os palpites da aba **Sugestão com IA Estatística**:

- **CSV (`SALVAR CSV`):** gera arquivo `.csv` com separador `;` e codificação **UTF-8 com BOM** (compatível com Microsoft Excel), contendo `Concurso Sugerido`, `Jogo`, `Dezenas`, `Soma`, `Ímpares`, `Primos` e `Padrão Paridade`.
- **PDF (`EXPORTAR PDF (CARTELAS)`):** gera documento **A4 retrato** com `jsPDF`, organizando **3 cartelas por página** com cabeçalho, rodapé numerado, aviso legal, lista das 15 dezenas, métricas (soma, primos, paridade), **gabarito visual 5×5** pronto para impressão e instruções de preenchimento.

---

## Capturas de Tela

### Mapa de Temperatura e Gráficos Interativos
![Mapa de temperatura e gráficos do dashboard](./docs/dashboard.png)

### Fechamento de Dezenas e Volante Interativo
![Tela de fechamento de dezenas](./docs/fechamentos.png)

### Sugestão com IA Estatística
![Tela de sugestões com relatório estatístico](./docs/ia-sugestoes.png)

### Histórico Geral de Concursos
![Tabela de histórico de concursos](./docs/historico.png)

---

## Tecnologias Utilizadas

**Frontend**
- [React 19](https://react.dev/) & [TypeScript](https://www.typescriptlang.org/)
- [Vite 6](https://vite.dev/)
- [Tailwind CSS 4](https://tailwindcss.com/) (`@tailwindcss/vite`)
- [Recharts](https://recharts.org/) (gráficos de barras e linhas)
- [Lucide React](https://lucide.dev/) (ícones)
- [jsPDF](https://github.com/parallax/jsPDF) (exportação de cartelas em PDF)

**Backend**
- [Node.js](https://nodejs.org/) & [Express 4](https://expressjs.com/)
- [tsx](https://tsx.is/) (execução TypeScript em desenvolvimento) & [esbuild](https://esbuild.github.io/) (bundle de produção)
- [`@google/genai`](https://www.npmjs.com/package/@google/genai) (endpoint opcional de sugestões com Gemini)
- [dotenv](https://www.npmjs.com/package/dotenv)

---

## Estrutura do Projeto

```text
.
├── docs/
│   ├── preview.png              # Prévia principal da aplicação
│   ├── dashboard.png            # Mapa de temperatura e gráficos
│   ├── fechamentos.png          # Motor de fechamentos e volante
│   ├── ia-sugestoes.png         # Relatório e palpites sugeridos
│   └── historico.png            # Tabela de histórico de concursos
├── src/
│   ├── data/
│   │   └── lotofacilHistory.ts  # Base local de fallback (30 concursos)
│   ├── utils/
│   │   ├── stats.ts             # Cálculo de frequências, atrasos, paridade, primos, soma e repetições
│   │   └── wheeling.ts          # Presets, algoritmo de fechamento e análise de cartões
│   ├── App.tsx                  # Interface principal, abas e exportações CSV/PDF
│   ├── index.css                # Importação Tailwind CSS, fontes e scrollbar
│   ├── main.tsx                 # Ponto de entrada React
│   └── types.ts                 # Interfaces TypeScript compartilhadas
├── server.ts                    # Servidor Express, rotas /api e integração Vite
├── index.html                   # HTML raiz
├── metadata.json                # Metadados do projeto
├── package.json                 # Dependências e scripts
├── tsconfig.json                # Configuração TypeScript
├── vite.config.ts               # Configuração Vite
└── .env.example                 # Modelo de variáveis de ambiente
```

---

## API do Servidor

| Método | Rota | Descrição |
| :---: | :--- | :--- |
| `GET` | `/api/lotofacil/results` | Busca até os 100 últimos concursos na API externa. Em caso de erro, retorna `{ success: false, fallback: true, draws: PRE_SEEDED_DRAWS }`. |
| `POST` | `/api/lotofacil/suggest-ai` | Recebe `{ drawsHistory }` (opcional; usa a base local se omitido) e retorna 4 combinações de 15 dezenas + `analysisText` usando Gemini (com fallback estatístico local se `GEMINI_API_KEY` não estiver definida ou houver erro na API). |

---

## Como Executar Localmente

### Pré-requisitos

- **Node.js** 18+ (recomendado 20+)
- **npm** (ou gerenciador equivalente)

### Passo a passo

1. Instale as dependências:
   ```bash
   npm install
   ```

2. (Opcional) Crie um arquivo `.env` a partir do modelo caso queira ativar o endpoint Gemini no servidor:
   ```bash
   cp .env.example .env
   ```

3. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```

4. Acesse no navegador:
   ```text
   http://localhost:3000
   ```

### Build de produção

```bash
npm run build
npm start
```

---

## Variáveis de Ambiente

Definidas em `.env.example`:

- `GEMINI_API_KEY` *(opcional)*: chave da API Gemini utilizada pela rota `POST /api/lotofacil/suggest-ai`. Sem ela, a rota utiliza o motor estatístico local de fallback.
- `APP_URL` *(opcional)*: URL base da aplicação em produção.

---

## Scripts Disponíveis

| Script | Comando | Função |
| :--- | :--- | :--- |
| `npm run dev` | `tsx server.ts` | Inicia o servidor Express com Vite em modo desenvolvimento na porta `3000`. |
| `npm run build` | `vite build && esbuild server.ts ...` | Gera o bundle do frontend e do servidor em `dist/`. |
| `npm start` | `node dist/server.cjs` | Executa o servidor compilado em produção (use `NODE_ENV=production`). |
| `npm run lint` | `tsc --noEmit` | Executa a verificação de tipos TypeScript. |
| `npm run clean` | `rm -rf dist server.js` | Remove artefatos de build. |
