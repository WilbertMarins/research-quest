# Research Quest — MVP orientado a especificações

<p align="center">
  <img src="apps/web/public/research-quest-logo.png" alt="Logo do Research Quest" width="320">
</p>

> Identidade visual do projeto, planejada para também se tornar o ícone da interface web.

Especificações de produto e implementação para a PoC **Research Quest**.

## Objetivo

Construir uma aplicação em que uma pessoa envia documentos e perguntas, um agente com RAG produz respostas fundamentadas em fontes, e a interface acompanha o ciclo de vida da tarefa.

## Estado atual

O fluxo vertical do MVP está implementado. A aplicação recebe TXT/MD, persiste embeddings locais, cria tarefas com uma fotografia dos documentos selecionados e executa pesquisas em background pelo Celery e RabbitMQ. A interface permite enviar documentos, selecionar fontes, fazer perguntas, acompanhar estados por polling, consultar respostas fundamentadas e reabrir o histórico.

A cobertura automatizada unitária, de integração, frontend e do fluxo principal foi criada, mas permanece **não executada** conforme a política deste projeto. O MVP deve ser tratado como uma PoC funcional ainda pendente de validação manual completa.

## Stack do MVP

- Python 3.12+
- FastAPI para API HTTP
- LangGraph para o fluxo do agente
- LangChain para integrações de LLM, embeddings e retrievers
- PostgreSQL com pgvector para persistência e busca vetorial
- Celery + RabbitMQ para execução em background
- Logs correlacionados; Langfuse é secundário
- Next.js + TypeScript para interface
- Docker Compose para ambiente local
- GNU Make para atalhos de desenvolvimento
- Ruff para lint e formatação do código Python
- pytest para testes

## Estrutura do monorepo

```text
apps/
├── api/                 # FastAPI e casos de uso
└── web/                 # Next.js e interface
infra/
└── docker/              # Arquivos auxiliares de containers
migrations/              # Migrações PostgreSQL/pgvector
packages/
└── contracts/           # Contratos compartilhados entre API e frontend
tests/
├── unit/
├── integration/
└── e2e/
```

## Como usar estas specs

1. Leia `research-quest-specs/specs/10-mvp-delivery/spec.md`.
2. Revise `research-quest-specs/specs/10-mvp-delivery/design.md`.
3. Execute as tarefas de `research-quest-specs/specs/10-mvp-delivery/tasks.md` em ordem.
4. Para cada atividade, implemente apenas o escopo definido e revise o diff sem executar testes.
5. Não avance para a próxima atividade enquanto os critérios da atual não estiverem atendidos.
6. Registre decisões arquiteturais relevantes em `research-quest-specs/decisions/`.

## Pré-requisitos

- Docker com Compose.
- GNU Make.
- Para desenvolvimento fora dos containers: Python 3.12 e `uv`.
- Para desenvolvimento do frontend fora dos containers: Node.js 20.9 ou superior e npm.

## Configuração local

Crie o arquivo local de ambiente sem versioná-lo:

```powershell
Copy-Item .env.example .env
```

Em Linux ou macOS, use `cp .env.example .env`. As credenciais do exemplo servem somente para desenvolvimento local. Preencha `GROQ_API_KEY` antes de usar geração real de respostas.

## Inicialização com Docker

Para subir PostgreSQL, API e frontend juntos, com os logs no terminal:

```bash
make up
```

A API fica disponível em `http://localhost:8000`, o frontend em `http://localhost:3000`, o PostgreSQL/pgvector em `localhost:5432` e o painel local do RabbitMQ em `http://localhost:15672`. Credenciais padrão são apenas locais e podem ser substituídas no `.env`.

O container da API aplica migrações pendentes antes de iniciar. Para executar em segundo plano ou encerrar os serviços sem remover os dados persistidos:

```bash
make start
make down
```

Outros atalhos disponíveis:

```bash
make help       # lista todos os comandos
make build      # constrói as imagens
make logs       # acompanha os logs
make ps         # mostra o estado dos serviços
make restart    # reinicia o ambiente em segundo plano
make migrate    # aplica as migrações pelo container da API
make ci         # executa localmente as verificações da CI
```

Os comandos `make up` e `make start` incluem PostgreSQL, RabbitMQ, API, worker Celery e web. O worker usa mensagens JSON, confirmação tardia e prefetch de uma tarefa por processo; o PostgreSQL continua sendo a fonte de verdade dos resultados.

O worker repete somente falhas transitórias conhecidas do provedor Groq: conexão, timeout, limite de requisições e erros internos. A política usa no máximo três tentativas por tarefa, backoff exponencial com jitter e respeita `Retry-After` numérico quando fornecido. Erros permanentes falham imediatamente com uma mensagem pública sanitizada.

Falhas permanentes e mensagens que esgotam as tentativas são rejeitadas sem requeue e encaminhadas para `research_quest.tasks.dead_letter`. O worker não consome essa fila. Para inspecionar o diagnóstico, abra o painel do RabbitMQ em `http://localhost:15672`, acesse **Queues and Streams** e selecione a fila de dead-letter. O estado `failed`, o código seguro e a mensagem pública persistidos no PostgreSQL continuam sendo a fonte de verdade para a aplicação.

## Demonstração do MVP

Com o ambiente saudável, abra `http://localhost:3000` e percorra o fluxo:

1. Envie `tests/e2e/fixtures/research-note.md` no painel **Adicione suas fontes**.
2. Confirme que o documento aparece como disponível e permanece listado após recarregar a página.
3. Selecione o documento e pergunte: `Como as respostas são fundamentadas?`
4. Inicie a pesquisa e acompanhe os estados exibidos pela interface.
5. Ao concluir, confira a resposta e o trecho listado em **Fontes**.
6. Abra novamente a pesquisa pelo histórico para confirmar que o resultado foi persistido.

Uma pergunta que não possa ser respondida pelos trechos recuperados deve produzir a indicação de evidência insuficiente, sem completar a resposta com conhecimento externo. Uma falha do provedor deve terminar em `failed` com mensagem pública, sem expor detalhes internos.

Durante a demonstração, os serviços podem ser acompanhados em outro terminal:

```bash
make ps
make logs
```

## Desenvolvimento sem containers de aplicação

Mantenha o PostgreSQL disponível e inicie a API na raiz:

```bash
make install
uv run alembic upgrade head
uv run fastapi dev apps/api/src/research_quest_api/main.py
```

Em outro terminal, inicie o frontend:

```bash
npm --prefix apps/web run dev
```

## Upload e indexação de documentos

Envie um arquivo como `multipart/form-data` no campo `file`:

```bash
curl -X POST http://localhost:8000/api/documents \
  -F "file=@notes.md;type=text/markdown"
```

Formatos aceitos: `.txt` com `text/plain` e `.md` com `text/markdown` ou `text/plain`. O conteúdo deve ser UTF-8, não pode conter somente espaços e deve respeitar `MAX_UPLOAD_BYTES` — 2 MiB por padrão.

Um documento novo retorna HTTP `201`, estado `completed`, quantidade de chunks e `created: true`. Conteúdo idêntico é detectado por SHA-256 e retorna o registro existente com HTTP `200` e `created: false`; o conteúdo integral nunca aparece na resposta.

Erros públicos possíveis:

- `413 file_too_large`: arquivo acima do limite configurado;
- `415 unsupported_extension` ou `unsupported_media_type`: formato não aceito;
- `422 invalid_encoding`, `empty_document` ou `chunk_limit_exceeded`;
- `503 embedding_failed`: falha sanitizada ao gerar embeddings locais.

O primeiro upload pode baixar o modelo configurado em `EMBEDDING_MODEL`. O MVP utiliza `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`, vetores de 384 dimensões e PyTorch CPU-only. Trocar modelo ou dimensão exige reindexação explícita; não altere apenas `EMBEDDING_DIMENSION` em uma base existente.

O contrato interativo fica disponível em `http://localhost:8000/docs`.

## Tarefas de pesquisa

Crie uma tarefa com uma pergunta e, opcionalmente, os UUIDs de documentos que já estejam em estado `completed`:

```bash
curl -X POST http://localhost:8000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"question":"Quais são os principais pontos?","document_ids":[]}'
```

Quando `document_ids` for omitido ou estiver vazio, a API seleciona todos os documentos concluídos disponíveis naquele instante. Essa seleção é persistida na tarefa e não muda com uploads posteriores. A criação retorna HTTP `201` e estado `queued`, publica somente o identificador da tarefa no RabbitMQ e não aguarda a execução do agente.

### Consistência da publicação

No MVP, a API confirma a transação no PostgreSQL antes de publicar a mensagem. Se o RabbitMQ não aceitar a publicação, a resposta será `503 task_queue_unavailable`, mas a tarefa continuará persistida em `queued` para diagnóstico e reconciliação operacional.

Essa estratégia evita perder o registro da solicitação, mas ainda possui uma janela entre o commit e a publicação. O MVP não recupera automaticamente tarefas presas nessa janela. Uma implantação de produção deve usar transactional outbox ou mecanismo equivalente para republicação confiável.

O worker adquire a tarefa com bloqueio de linha. Somente tarefas `queued` ou `retrying` podem iniciar uma execução; entregas duplicadas para tarefas já em processamento ou em estado terminal são ignoradas sem incrementar tentativas ou sobrescrever resultados.

Consulte uma tarefa ou liste as mais recentes:

```bash
curl http://localhost:8000/api/tasks/UUID_DA_TAREFA
curl "http://localhost:8000/api/tasks?limit=20&offset=0"
```

A listagem ordena da mais nova para a mais antiga, aceita `limit` entre 1 e 100 e informa `has_more`. Os estados públicos são `queued`, `running`, `waiting_for_tool`, `retrying`, `completed` e `failed`. ID inexistente retorna `404 task_not_found`; pergunta vazia ou seleção de documentos inválida retorna HTTP `422`.

## Migrações

Crie uma revisão somente depois de alterar os modelos persistentes:

```bash
uv run alembic revision --autogenerate -m "describe change"
uv run alembic upgrade head
```

Não edite uma migração que já tenha sido aplicada em ambientes compartilhados; crie uma nova revisão.

## Qualidade do código Python com Ruff

Ruff é usado como linter e formatador. Os comandos são sempre manuais e não executam testes:

```bash
make lint          # equivale a: uv run ruff check .
make format-check  # equivale a: uv run ruff format --check .
make format        # equivale a: uv run ruff format .
```

`make format` altera os arquivos Python; `make lint` e `make format-check` apenas verificam.

## Integração contínua com GitHub Actions

O workflow `.github/workflows/ci.yml` é executado em pull requests, pushes para `main` e acionamentos manuais. Ele instala versões fixas de Python, `uv` e Node.js e então executa `make ci`, que verifica:

- lint e formatação do Python com Ruff;
- tipos do frontend com TypeScript;
- build de produção do frontend.

As suítes `pytest` e Vitest não fazem parte da CI enquanto vigorar a regra de não executar testes automaticamente.

Para executar exatamente os comandos de qualidade e build antes de enviar ao GitHub:

```bash
make ci
```

Para simular o próprio workflow localmente, instale o [`act`](https://nektosact.com/installation/) e mantenha o Docker em execução. No Windows:

```powershell
winget install nektos.act
```

Depois, liste os jobs ou execute o evento de pull request com logs no terminal:

```bash
make ci-act-list
make ci-act
```

Os comandos equivalentes são `act pull_request --list --workflows .github/workflows/ci.yml` e `act pull_request --workflows .github/workflows/ci.yml`. A simulação do `act` é útil, mas não é idêntica aos runners hospedados pelo GitHub; a confirmação definitiva continuará aparecendo na aba **Actions** do repositório após o push.

## Testes — apenas referência

Os testes são criados com cada incremento, mas não são executados automaticamente neste fluxo. Os comandos previstos para execução manual são:

```bash
uv run pytest                                      # backend e fluxo principal
uv run pytest tests/e2e/test_research_flow.py     # somente o fluxo vertical fake
npm --prefix apps/web test                        # componentes e cliente web
```

O teste em `tests/e2e/test_research_flow.py` usa SQLite, embeddings determinísticos e recuperação e geração fake. Ele cobre upload, criação assíncrona, execução do agente e consulta da resposta com fonte sem chamar Groq ou RabbitMQ.

Até que haja uma execução manual registrada, o estado de todas as suítes deve ser considerado **não executado**, nunca aprovado implicitamente.

A baseline de recuperação vetorial é opt-in porque carrega o modelo local configurado e pode baixá-lo na primeira execução. Para avaliá-la manualmente:

```bash
uv run pytest -m evaluation tests/evaluation
```

O corpus inicial em português verifica se o trecho esperado aparece entre os dois primeiros resultados. Essa avaliação também não faz parte da CI e não foi executada automaticamente.

## Limitações conhecidas

- A PoC atende um único usuário local e não possui autenticação, autorização ou isolamento entre usuários.
- Apenas arquivos TXT e Markdown em UTF-8 são aceitos; PDF e outros formatos não fazem parte do MVP.
- O acompanhamento usa polling. SSE, WebSocket e notificações não foram implementados.
- O plano gratuito e os limites de requisição do Groq podem causar retries ou indisponibilidade temporária.
- O primeiro upload pode demorar enquanto o modelo local de embeddings é baixado e carregado.
- A criação confirma a tarefa no PostgreSQL antes de publicá-la. Não há transactional outbox nem recuperação automática para uma publicação perdida.
- A fila de dead-letter exige inspeção e tratamento manual pelo painel do RabbitMQ.
- A interface textual é funcional, mas a direção visual em pixel art permanece secundária.
- Langfuse, métricas operacionais, deploy de produção e estratégia de backup não foram implementados.
- As suítes automatizadas estão presentes, mas nenhum resultado de execução é afirmado neste README.

## Política de trabalho

- Preferir commits lógicos com **500 linhas alteradas ou menos**.
- Dividir tarefas que provavelmente excedam esse limite.
- Não executar testes durante este fluxo; registrar a validação automatizada como não executada.
- Tratar `research-quest-specs/` como referência local e não incluir seus arquivos em commits.
- Não incluir arquivos gerados, segredos, dependências vendorizadas ou alterações sem relação com a tarefa.
- Não implementar funcionalidades fora das specs sem alinhar o escopo primeiro; eventuais ajustes nas specs permanecem locais e não são versionados.
- Não fazer chamadas reais a provedores de LLM nos testes unitários.
- Usar mocks/fakes nos testes e reservar integrações reais para testes explicitamente configurados.

## Ordem de implementação do MVP

1. Fundação, configuração e ambiente local.
2. Ingestão de documentos e chunking.
3. Embeddings locais e busca vetorial.
4. Modelo, API e seleção de documentos das tarefas.
5. Grafo do agente e resposta fundamentada via Groq.
6. Execução em background e estados persistidos.
7. Interface para upload, pergunta, polling, fontes e histórico.
8. Cobertura automatizada não executada e documentação final.

Celery e RabbitMQ já integram o fluxo vertical. SSE, Langfuse e pixel art permanecem evoluções secundárias.

## Escopo da primeira PoC

A PoC é para um único usuário local, sem autenticação, billing, multi-tenancy ou implantação em produção. A arquitetura deve permitir evolução, mas não deve antecipar complexidade sem necessidade.
