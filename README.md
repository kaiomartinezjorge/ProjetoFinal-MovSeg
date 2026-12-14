# Documentação Técnica: Sistema de Rastreabilidade MovSeg

**Móveis Matos & Lopes Ltda.** (Ponte Nova/MG • Projeto Integrador SENAI CFP São Vicente de Paulo)  
**Status do Documento:** Implementação do sistema de coleta e acompanhamento

---

## 1. Visão Geral e Contexto do Projeto

O **MovSeg** é um sistema de rastreabilidade industrial, logística e de pós-venda voltado para o controle rigoroso da qualidade, integridade de embalagem e registro imutável de marcos operacionais da **Móveis Matos & Lopes Ltda.**

### O Problema Central
O fluxo reúne três marcos internos (**Fabricação**, **Inspeção** e **Embalagem**) e quatro pontos de coleta (**Saída da fábrica**, **Antes da entrega**, **Chegada ao cliente** e **Após a entrega**). A comparação das evidências ajuda a equipe a identificar em que intervalo o estado do móvel ou da embalagem mudou e a fundamentar o parecer técnico de assistência.

### Objetivo e Premissa Base de Negócio
Cada registro associa a unidade à etapa, ao responsável, ao horário e aos arquivos enviados.

- **Aplicativo móvel (Flutter):** Operadores e inspetores registram as etapas internas. Entregadores registram a carga antes da entrega, a chegada e a condição após a entrega. O aplicativo usa a câmera do celular e coleta a localização conforme a etapa e as permissões.
- **Portal web (Next.js):** A tela `/painel` reúne as unidades por ordem de produção. A equipe autorizada consulta as evidências, analisa ocorrências e acompanha indicadores. A tela `/rastreio` oferece a consulta pública pelo código da etiqueta.
- **API (Java 21 + Spring Boot + PostgreSQL):** Valida os perfis e a sequência de etapas, armazena os arquivos e calcula o encadeamento SHA-256 para detectar alterações.

---

## 2. Estrutura do Monorepo e Pilha Tecnológica

O repositório segue uma organização convencional de monorepo desacoplada por responsabilidade:

```text
ProjetoFinal-MovSeg/
├── backend/            # API REST centralizada (Java 21, Spring Boot 4.1, Gradle, Flyway, PostgreSQL)
├── web/                # Portal Web Administrativo e Passaporte Público (Next.js 16, TypeScript, Tailwind CSS)
├── mobile/             # Aplicativo Mobile dos Entregadores (Flutter 3, Dart, ImagePicker, Geolocator)
├── docker-compose.yml  # Infraestrutura local (PostgreSQL 16)
└── README.md           # Documentação técnica e guia operacional
```

### API e PostgreSQL no Render para o TCC

O [Blueprint](render.yaml) cria a API `movseg-api` e o banco `movseg-db`. O serviço Web já publicado continua separado.

**Use apenas dados de teste.** No [plano gratuito do Render](https://render.com/docs/free), o banco expira após 30 dias. As 11 ilustrações dos exemplos fazem parte da API. Fotos e vídeos enviados pelos usuários ficam no disco temporário e podem desaparecer ao suspender, reiniciar ou republicar o serviço. Para uso permanente, providencie armazenamento persistente, banco sem expiração e backups antes de receber dados reais.

1. No [painel do Render](https://dashboard.render.com/), abra **New → Blueprint**. Selecione o repositório do MovSeg, branch `main` e arquivo `render.yaml` na raiz do repositório.
2. Em `ADMIN_BOOTSTRAP_EMAIL` informe o e-mail do administrador. Em `ADMIN_BOOTSTRAP_PASSWORD` defina uma senha exclusiva de pelo menos 12 caracteres e no máximo 72 bytes. Guarde-a em um gerenciador de senhas. Use apenas o painel para informar os valores.
3. Confira se aparecem somente a API e o banco em plano **Free**. Escolha **Deploy Blueprint**. O Render fornece a conexão interna, as credenciais do banco e a chave JWT. O Flyway aplica o esquema ao iniciar.
4. Abra o serviço `movseg-api`. Quando estiver **Live**, copie sua URL pública HTTPS. Acesse `/actuator/health/readiness` nessa URL e confira se o estado é `UP`.
5. Preencha o ambiente do portal conforme a tabela abaixo. Após o primeiro login, remova `ADMIN_BOOTSTRAP_EMAIL` e `ADMIN_BOOTSTRAP_PASSWORD` do ambiente da **API** e selecione **Save and deploy**. O usuário continua no banco. Teste o acesso outra vez.

#### Dados fictícios para a apresentação

O Blueprint do TCC ativa `MOVSEG_TCC_ENABLED=true` e mantém `MOVSEG_DEMO_ENABLED=false`. Depois de provisionar o administrador, a API insere os exemplos em uma única transação somente se existir apenas a conta ativa `ADMIN-INICIAL` e não houver produtos ou unidades cadastrados. Reiniciar o serviço preserva os registros e as senhas. Para outro ambiente, desative `MOVSEG_TCC_ENABLED` antes da primeira inicialização. Desativar a carga depois não apaga registros.

- No portal, use a conta de administrador provisionada no Render. No app, use `entregador@movseg.com.br` e o valor gerado pelo Render em `MOVSEG_TCC_ENTREGADOR_PASSWORD` no primeiro cadastro. Guarde a senha em local privado. Para alterá-la depois, use a operação administrativa de troca de senha.
- A equipe de fábrica e a inspetora aparecem como autores históricos com login desativado. A senha pública de demonstração local permanece bloqueada no perfil `prod`.
- Confira `/rastreio/MOV-SEC-5520-RK` para o rack com avaria no recebimento e `/rastreio/MOV-SEC-8893-XP` para o roupeiro em trânsito. Em **Auditoria**, a verificação inicial deve mostrar respectivamente seis e cinco arquivos íntegros.
- Se o Blueprint já existir, sincronize a revisão de `render.yaml` antes de conferir a carga. Não apague uma base existente para repetir a apresentação.

### Portal no Render

Use um [Web Service Node.js](https://render.com/docs/deploy-nextjs-app). O portal executa rotas de API e o proxy de sessão no servidor. A API Spring Boot precisa de uma implantação separada para o login e o rastreio funcionarem.

| Campo | Valor |
| --- | --- |
| Root Directory | `web` |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/login` |

Em **Environment**, configure os valores antes do build.

| Variável | Valor esperado |
| --- | --- |
| `MOVSEG_RELEASE` | `true` |
| `MOVSEG_WEB_ORIGIN` | Origem HTTPS exata usada no navegador, como `https://projetofinal-movseg.onrender.com` |
| `MOVSEG_API_URL` | Origem HTTPS da API Java, como `https://sua-api.onrender.com` |
| `MOVSEG_CONTROLADOR` | Nome de quem responde pelo tratamento de dados |
| `MOVSEG_PRIVACIDADE_EMAIL` | E-mail válido para solicitações de privacidade |
| `MOVSEG_RETENCAO_TEXTO` | Descrição da regra de retenção adotada |

Substitua os exemplos pelos endereços reais. Use as duas origens sem barra final, caminho ou `/api/v1`. Deixe `MOVSEG_LOCAL_HTTP` desativada. O Next.js usa a porta `PORT` fornecida pelo Render.

Escolha **Save, rebuild, and deploy**. Ao migrar de Yarn para npm, use **Manual Deploy → Clear build cache & deploy**. Confira se o log contém `next build` antes de `next start`. Se aparecer HTTP 503 com “Configuração de publicação incompleta”, procure `[MovSeg]` nos logs de inicialização do portal. A mensagem informa quais campos corrigir sem registrar seus valores. Teste a tela de login e a consulta de uma etiqueta de teste para verificar a comunicação com a API.

### Pilha Tecnológica
- **Backend (`backend/`):** Java 21 + **Spring Boot 4.1** (Spring Web, Spring Data JPA, Spring Security + JWT, Bean Validation, Flyway, Springdoc OpenAPI).
- **Banco de Dados:** **PostgreSQL** com colunas `JSONB` para especificações técnicas e checklists dinâmicos, além de triggers `BEFORE UPDATE OR DELETE` garantindo comportamento *append-only* (WORM).
- **Armazenamento de mídia:** A API grava em `./storage/evidences` por padrão. Use `STORAGE_DIR` para configurar um volume persistente. Os marcos exigem uma foto ou um vídeo nos formatos aceitos pela API.
- **Web Administrativo (`web/`):** **Next.js 16** (App Router), React 19, TypeScript e Tailwind CSS v4.
- **Mobile Entregadores (`mobile/`):** **Flutter** (Dart) com captura oficial de câmera (foto e vídeo), cálculo local de SHA-256, geolocalização GPS e exibição de QR Code para validação pelo cliente.

---

## 3. Identidade visual MovSeg

O portal e o aplicativo usam a logo MovSeg e a paleta fornecida.

| Token / Papel | Código Hex | Aplicação Principal |
| :--- | :--- | :--- |
| Azul-noite | `#0D1321` | Navegação e textos principais. |
| Azul-marinho | `#1F2B42` | Botões principais e superfícies escuras. |
| Azul-aço | `#405A74` | Links, ícones e foco. |
| Azul-acinzentado | `#768AA7` | Bordas e detalhes visuais. |
| Creme | `#EEEBDA` | Superfícies claras e contraste em superfícies escuras. |

- **Tipografia:** `Space Grotesk` (títulos e métricas), `Work Sans` (textos e descrições) e `JetBrains Mono` (SKUs, QR Codes, carimbos temporais e hashes SHA-256).
- **Detalhes no portal:** Cobre (`#934625` em fundos claros e `#EFB48C` em fundos escuros), linhas tracejadas e numeração de etapas retomam as etiquetas e o trajeto de cada móvel.

---

## 4. Requisitos Funcionais, Papéis e Restrições

### Separação de Perfis
- **`ADMIN` / `SUPERVISOR_QUALIDADE` (web):** Gerencia catálogo, etiquetas e checklists, apura a origem das avarias e consulta indicadores. Os perfis também podem registrar etapas internas.
- **`ENTREGADOR` (mobile):** Identifica a unidade pela etiqueta ou número de série e registra `TRANSPORTE`, `RECEBIMENTO` e `POS_ENTREGA`.
- **`OPERADOR_FABRICA` / `INSPETOR` (mobile):** Registra os marcos internos `FABRICACAO`, `INSPECAO`, `EMBALAGEM` e `EXPEDICAO`.
- **Consulta pública:** Mostra produto, situação, etapas e horários vinculados à etiqueta.

### Requisitos Funcionais Principais
- **RF01:** Autenticação JWT com separação de acesso por plataforma (Web Admin vs. Mobile Entregador).
- **RF02:** Cadastro de produtos, especificações técnicas e checklists dinâmicos (`JSONB`).
- **RF03:** Emissão de unidades rastreáveis (`UNIDADE_MOVEL`) com código QR e `chain_id` exclusivos.
- **RF04:** Registro sequencial de sete marcos (`FABRICACAO`, `INSPECAO`, `EMBALAGEM`, `EXPEDICAO`, `TRANSPORTE`, `RECEBIMENTO`, `POS_ENTREGA`) com encadeamento SHA-256.
- **RF05:** Upload e streaming de evidências fotográficas e **em vídeo** com hash SHA-256 individual.
- **RF06:** Abertura automática de `OCORRENCIA_AVARIA` quando um marco é registrado com `REPROVADO` ou `houveAvaria = true`.
- **RF07:** Triagem e parecer técnico de ocorrências no Portal Web com atribuição da etapa responsável (`FABRICACAO` a `CLIENTE_RECEBIMENTO`) e decisão (`GARANTIA_APROVADA`, `IMPROCEDENTE`).
- **RF08:** Indicadores de avarias por origem apurada, linha de produto, tipo, cliente e transportadora.
- **RF09:** Revalidação da árvore de Merkle / cadeia SHA-256 e consulta pública LGPD via QR Code.

### Restrições Arquiteturais Atendidas
- **Arquitetura Aberta e Baixo Custo:** Construído 100% com tecnologias open-source (Java/Spring, PostgreSQL, Next.js, Flutter), pronto para integração futura com ERP via REST/OpenAPI.
- **Independência de Registros:** Marcos internos e de entrega são obrigatórios e auditáveis independentemente de ação do cliente final.
- **Controle de dados:** A consulta pública usa uma resposta reduzida. Fotos, observações internas e dados do destinatário ficam fora dessa resposta. A mídia exige autenticação.

---

## 5. Modelo de Dados (DER)

```mermaid
erDiagram
    PRODUTO ||--o{ UNIDADE_MOVEL : "possui exemplares"
    UNIDADE_MOVEL ||--o{ MARCO_RASTREABILIDADE : "registra ciclo de vida"
    USUARIO ||--o{ MARCO_RASTREABILIDADE : "executa / audita"
    MARCO_RASTREABILIDADE ||--o{ EVIDENCIA_MIDIA : "comprova foto/video SHA-256"
    UNIDADE_MOVEL ||--o{ OCORRENCIA_AVARIA : "gera chamado"
    MARCO_RASTREABILIDADE ||--o| OCORRENCIA_AVARIA : "origina deteccao"

    PRODUTO {
        uuid id PK
        varchar sku UK
        varchar nome
        varchar linha_producao
        jsonb especificacoes_tecnicas
        jsonb checklist_padrao
        timestamp created_at
    }

    UNIDADE_MOVEL {
        uuid id PK
        uuid produto_id FK
        varchar numero_serie UK
        varchar lote_fabricacao
        varchar ordem_producao
        varchar codigo_qr UK
        varchar chain_id
        varchar transportadora
        varchar destino_cidade
        varchar cliente_destinatario
        varchar status_atual "EM_FABRICACAO, INSPECIONADO, EMBALADO, EXPEDIDO, EM_TRANSPORTE, EM_RECEBIMENTO, ENTREGUE, AVARIADO"
        timestamp created_at
    }

    USUARIO {
        uuid id PK
        varchar matricula_ou_client_id UK
        varchar nome
        varchar email UK
        varchar senha_hash
        varchar perfil "ADMIN, SUPERVISOR_QUALIDADE, ENTREGADOR, OPERADOR_FABRICA, INSPETOR, INTEGRACAO_API"
        varchar terminal_ou_veiculo
        boolean ativo
        timestamp created_at
    }

    MARCO_RASTREABILIDADE {
        uuid id PK
        uuid unidade_movel_id FK
        uuid responsavel_id FK
        varchar etapa "FABRICACAO, INSPECAO, EMBALAGEM, EXPEDICAO, TRANSPORTE, RECEBIMENTO, POS_ENTREGA"
        varchar resultado "APROVADO, APROVADO_COM_RESSALVA, REPROVADO"
        varchar local_descricao
        text observacoes
        jsonb checklist_metadados
        decimal latitude
        decimal longitude
        varchar hash_bloco "SHA-256 do registro atual"
        varchar hash_integridade_anterior "Encadeamento estilo ledger (SHA-256)"
        timestamp registrado_em
    }

    EVIDENCIA_MIDIA {
        uuid id PK
        uuid marco_id FK
        varchar storage_key UK
        varchar hash_sha256
        varchar tipo_evidencia "FOTO_PRODUTO, FOTO_EMBALAGEM, FOTO_LACRE, FOTO_CARGA, FOTO_ENTREGA, FOTO_AVARIA, VIDEO_TRANSPORTE, VIDEO_ENTREGA, VIDEO_AVARIA, TERMO_ASSINADO"
        varchar mime_type "image/jpeg, image/png, video/mp4, application/pdf"
        bigint tamanho_bytes
        varchar legenda
        integer duracao_segundos
        timestamp uploaded_em
    }

    OCORRENCIA_AVARIA {
        uuid id PK
        uuid unidade_movel_id FK
        uuid marco_deteccao_id FK
        varchar etapa_responsavel_apurada "FABRICACAO, INSPECAO, EMBALAGEM, EXPEDICAO, TRANSPORTE, CLIENTE_RECEBIMENTO, INDETERMINADA"
        varchar tipo_avaria
        text descricao_avaria
        text parecer_tecnico
        varchar status_chamado "ABERTO, EM_ANALISE, GARANTIA_APROVADA, IMPROCEDENTE"
        uuid analisado_por_id FK
        timestamp aberto_em
        timestamp encerrado_em
    }
```

### Diretrizes de Imutabilidade no Banco de Dados
- **Registros somente para inclusão:** As tabelas de marcos e evidências usam gatilhos do PostgreSQL definidos em [V1__init_schema.sql](backend/src/main/resources/db/migration/V1__init_schema.sql) para bloquear alterações e exclusões.
- **Encadeamento SHA-256:** A auditoria recalcula a cadeia. Ao abrir uma evidência, a API compara o arquivo com o hash registrado. O formato dos novos blocos inclui os hashes das evidências e o vínculo com a unidade, conforme a [migração V2](backend/src/main/resources/db/migration/V2__versionar_hash_de_marcos.sql). Blocos anteriores continuam verificáveis no formato original.

---

## 6. Como Executar o Projeto

Consulte a [revisão de lançamento](docs/release.md) para os requisitos de produção, testes, variáveis, migrações e rollback.

### 1. Infraestrutura (PostgreSQL)
```bash
docker compose up -d
```
Também é possível usar uma instância PostgreSQL local. Configure `DB_URL`, `DB_USER` e `DB_PASSWORD` no ambiente ou em `backend/config/application.properties`, um arquivo de configuração local. Por exemplo, para um banco na porta 5433, use `DB_URL=jdbc:postgresql://localhost:5433/movseg`. O armazenamento de evidências usa o volume local da API, então apenas o PostgreSQL é necessário para executar o projeto.

### 2. Backend Centralizado (`backend/`)
```bash
cd backend
./gradlew bootRun        # Linux/macOS
.\gradlew.bat bootRun    # Windows
```
- Verifique a API em `http://localhost:8080/api/v1/health`.
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- Executar testes automatizados: `.\gradlew.bat test`
- Para habilitar os dados de demonstração em um banco novo, use `$env:MOVSEG_DEMO_ENABLED = "true"` no PowerShell ou `export MOVSEG_DEMO_ENABLED=true` no Bash antes de iniciar a API. Em produção, mantenha a demonstração desativada, provisione as contas da equipe e defina um `JWT_SECRET` forte e persistente. Sem essa variável, a API gera uma chave a cada inicialização. Bancos que já receberam as contas de demonstração precisam ter essas contas desativadas ou substituídas antes do uso real.

### 3. Portal Web Administrativo (`web/`)
```bash
cd web
npm ci
npm run dev
```
- Acesse `http://localhost:3000` para a página inicial, `/login` para o portal ou `/rastreio` para a consulta pela etiqueta. O código `MOV-SEC-8893-XP` está disponível com os dados de demonstração.

Com a base de demonstração recém-criada, `MOV-SEC-8893-XP` abre um roupeiro em transporte com cinco das sete etapas registradas. No portal da equipe, `MOV-SEC-5520-RK` abre um rack com avaria detectada na chegada e um chamado aguardando parecer. As imagens desses históricos são ilustrações de demonstração. A consulta pública exibe a situação e as etapas registradas, com seus resultados e horários.

### 4. Aplicativo móvel para coleta (`mobile/`)
```bash
cd mobile
flutter pub get
flutter run --dart-define=API_URL=http://10.0.2.2:8080
```
Para testar a interface Flutter no Chrome, use `flutter run -d chrome --web-port=3001 --dart-define=API_URL=http://localhost:8080`. A API aceita essa origem por padrão. Se você definir `CORS_ALLOWED_ORIGINS`, inclua `http://localhost:3001` e a origem usada pelo portal. Use o app nativo para verificar permissões e captura no aparelho.

### Credenciais de demonstração
| Perfil | E-mail | Senha | Plataforma |
| :--- | :--- | :--- | :--- |
| **Administrador (`ADMIN`)** | `admin@movseg.com.br` | `MovSeg@2026` | Portal Web (`web/`) |
| **Entregador (`ENTREGADOR`)** | `entregador@movseg.com.br` | `MovSeg@2026` | App Mobile (`mobile/`) |
| **Inspetora CQ (`INSPETOR`)** | `inspetor@movseg.com.br` | `MovSeg@2026` | App Mobile (`mobile/`) |
| **Operador (`OPERADOR_FABRICA`)** | `operador@movseg.com.br` | `MovSeg@2026` | App Mobile (`mobile/`) |
