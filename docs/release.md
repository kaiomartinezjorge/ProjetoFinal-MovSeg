# MovSeg | Revisão de lançamento

Revisão de 14/12/2026 sobre o commit f507904. **Veredito inicial BLOQUEADO.** O escopo inclui o portal Next.js, o aplicativo Flutter e a API Spring Boot. Não há processamento de pagamentos ou cadastro público de contas no projeto. A paridade foi avaliada por operação e perfil. O portal administra o catálogo e a assistência. O app registra as vistorias. O perfil ENTREGADOR usa o app. A API decide a autorização final.

## Fase 1 e acompanhamento das correções

Na tabela, `J/` corresponde a `backend/src/main/java/br/com/movseg/`, `W/` a `web/src/` e `M/` a `mobile/lib/`. Os itens C06 a C08 surgiram na validação integrada.

| ID e gravidade | Plataforma e arquivo | Risco inicial | Tratamento e comprovação |
|---|---|---|---|
| B01 BLOQUEADOR | Backend · J/config/PublicacaoConfig.java, J/config/DataSeeder.java, J/service/AuthService.java | Credenciais públicas de demonstração persistiam em bancos reaproveitados. | O perfil prod recusa contas de exemplo ativas com senha original, segredos em branco e configuração insegura. Login e reativação protegem contra a senha publicada fora da demonstração. Testado em PublicacaoConfigTest. |
| B02 BLOQUEADOR | Web · W/app/api/v1/[...path]/route.ts, W/proxy.ts, W/lib/publicacao.ts | Omissão da flag de publicação retirava Secure e HSTS. | Proteção por padrão em produção, origens HTTPS exatas, cookies HttpOnly e SameSite=Lax, verificação de Origin em mutações. Falha de configuração retorna 503. O teste HTTP local usa origens de loopback explícitas. |
| B03 BLOQUEADOR | Mobile · M/services/api_client.dart, M/main.dart, M/screens/novo_registro_screen.dart | Identidade armazenada podia liberar a tela antes da validação. Havia risco de manter rotas abertas ou salvar coleta sem dono após expiração. | Restauração depende de renovação bem-sucedida. O token de acesso fica em memória. A árvore de navegação acompanha a identidade. A coleta mantém a chave do autor. Testes de rede, 401 e renovação concorrente. |
| B04 BLOQUEADOR | Todos · W/app/privacidade/page.tsx, M/screens/privacidade_screen.dart, mobile/tool/release.dart, mobile/ios/Runner/Runner.entitlements | Canal de privacidade e URL da API podiam faltar no release. Não havia comprovação de binários, assinaturas e declarações. | Validação de configuração, canal de solicitação, Keychain, splash com ícone existente e etapas de build nativo na CI. **Pendente** testar atualização e assinatura nos dois sistemas, preencher dados reais, publicar a política e validar as lojas. |
| C01 CRÍTICO | Backend e Web · J/service/AuthService.java, J/domain/repository/UsuarioRepository.java, J/config/LimitesApiFilter.java, backend/src/main/resources/application-prod.yml | Entidade carregada antes do bloqueio podia refletir senha antiga. Endereço encaminhado não tinha fronteira explícita de confiança. | Consulta de ID antes de carregar o usuário bloqueado. Cabeçalhos encaminhados desligados por padrão, proxy explícito e cota por origem. LimitesApiFilterTest cobre a origem confiável. Testar a topologia real. |
| C02 CRÍTICO | Web e Mobile · W/app/operacoes/page.tsx, W/app/auditoria/page.tsx, M/screens/home_shell.dart | A primeira página ocultava unidades e links diretos. | Controles Anterior e Próxima, preservação da busca e consulta da unidade solicitada pelo ID autorizado. |
| C03 CRÍTICO | Todos · J/service/ProdutoService.java, W/app/checklists/page.tsx, M/models/movseg_models.dart | Dados inválidos podiam interromper a inspeção ou sobrescrever respostas de códigos repetidos. | Validação de tipo, tamanho e unicidade, geração de código livre após remoção, respeitando os perfis. Testes de integração e de formato. |
| C04 CRÍTICO | Web e Mobile · W/app/operacoes/page.tsx, M/screens/novo_registro_screen.dart | Reenvio com chave nova após timeout, sobrescrita de coleta ilegível e falso erro de envio após confirmação. | Chave reutilizada no formulário inalterado, envio protegido, limpeza separada e bloqueio de gravação quando a restauração falha. O teste E2E descarta a primeira resposta depois de a API confirmar o marco. |
| C05 CRÍTICO | Todos · .github/workflows/verificar-release.yml, web/e2e, mobile/test, backend/src/test | Cobertura inicial insuficiente em produção, renovação, permissões, migrações e reenvio. | E2E em três motores, integração PostgreSQL e H2, testes Flutter e auditoria OSV. Restam os testes nativos e de infraestrutura. |
| C06 CRÍTICO | Backend · J/service/UnidadeMovelService.java, backend/src/main/resources/db/migration/V5__cadeia_unica.sql | RF03 previa unicidade, mas o hash reduzido da etiqueta admitia colisões. | UUID aleatório no formato #MOV- seguido de 32 caracteres hexadecimais e índice único. A V5 não reescreve o histórico. Verificar duplicatas antes de migrar. |
| C07 CRÍTICO | Web · W/app/login/page.tsx | No WebKit o usuário digitado antes da hidratação podia desaparecer e manter o botão desabilitado. | Leitura dos campos no envio, método POST e ativação após hidratação. Testado nos três motores. |
| C08 CRÍTICO | Web · W/app/painel/page.tsx, W/components/AcessoUnidade.tsx | Só a API oferecia concessão de acesso às novas unidades para as equipes de campo. | Administração e supervisão podem conceder e revogar pelo histórico. O backend continua verificando o escopo. Cobertura E2E e de acesso direto à mídia. |
| M01 MÉDIO | Backend e Web · J/domain/repository/MarcoRastreabilidadeRepository.java, J/domain/repository/OcorrenciaAvariaRepository.java, W/lib/api.ts | Consultas em cascata e listagens abertas podiam crescer sem limite. | EntityGraph nos históricos e listagens, paginação e filtro de chamados no servidor. Medir SQL e latência com dados representativos antes de dimensionar. |
| M02 MÉDIO | Todos · W/components/Metricas.tsx, M/main.dart, J/controller/MetricasClienteController.java, W/app/painel/page.tsx | Observabilidade de cliente insuficiente, falha de semântica na lista de indicadores e ausência de plano de recuperação. | Métricas agregadas opcionais, correção de dt/dd, teste axe, roteiro abaixo. Ainda faltam métricas de campo, alerta externo e crash nativo. |
| L01 BAIXO | Todos · .gitignore, README.md, mobile/pubspec.lock, backend/bin, mobile/android/build | Arquivos gerados no Git, tela órfã, pacote descontinuado e instruções obsoletas. | Artefatos retirados do índice, tela sem referências e lockfile npm vazio da API removidos. Atualização do armazenamento seguro para a linha 10 e remoção das dependências descontinuadas js e flutter_secure_storage_macos. ESLint 9 ainda requer planejamento de atualização. |

## Fase 2 | Contratos e implantação

- `GET /api/v1/produtos`, `GET /api/v1/auth/usuarios`, `GET /api/v1/ocorrencias` e `GET /api/v1/unidades` preservam a resposta em array. Use `pagina` de 0 a 100000 e `tamanho` de 1 a 100, com padrão 0 e 50. O app pede 30 unidades. Ocorrências aceitam `status`, `unidade` (UUID) e `busca`. Confirmar paginação em consumidores externos antes de liberar. O aplicativo recebe os checklists na unidade.
- Um checklist aceita até 50 objetos com os quatro campos de texto não vazios `codigo` (60), `categoria` (100), `item` (500) e `criterio` (500). Códigos devem ser únicos sem distinguir maiúsculas. Revisar registros antigos fora do formato em homologação. A revisão não modifica dados existentes.
- Os perfis ADMIN e SUPERVISOR_QUALIDADE têm acesso global às unidades. OPERADOR_FABRICA registra fabricação, embalagem e expedição. INSPETOR registra inspeção. ENTREGADOR registra expedição, transporte, recebimento e pós-entrega. INTEGRACAO_API pode registrar todas as etapas dentro do seu escopo. A API exige sequência e ao menos uma foto ou vídeo por marco.
- JWT de 15 minutos e refresh rotativo com validade absoluta de sete dias. Logout e revogação invalidam a sessão no servidor. O portal usa cookies protegidos. O Flutter nativo guarda o refresh no armazenamento seguro, remove dados legados de preferências e cifra arquivos de rascunho. A retomada offline depende de reabrir a mesma unidade com o mesmo usuário e reenviar. Não existe sincronização automática em segundo plano.
- O coletor opcional `POST /api/v1/dashboard/metricas` recebe evento enumerado e valor numérico, exige autenticação e alimenta `movseg.cliente` no Micrometer. Web envia LCP e INP em milissegundos, CLS sem unidade e erros. Mobile contabiliza falhas Dart e Flutter. Não transmite stack, conteúdo ou ID da unidade na métrica. Não cobre encerramentos nativos nem erros anteriores ao login.

### Configuração por ambiente

| Ambiente | Configuração |
|---|---|
| Desenvolvimento | Banco local, `npm run dev` e API local. Ativar `MOVSEG_DEMO_ENABLED=true` somente em base descartável. O Playwright define `MOVSEG_LOCAL_HTTP=true` apenas no servidor 127.0.0.1 de teste. |
| Homologação | Usar o perfil prod e valores exclusivos de homologação para banco, volume, credenciais, domínio, assinatura e contato. Usar contas sintéticas sem senha de demonstração. |
| Produção API | `SPRING_PROFILES_ACTIVE=prod`, `MOVSEG_DEMO_ENABLED=false`, `DB_URL`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET` aleatório e persistente com ao menos 43 caracteres, `STORAGE_DIR` em volume persistente protegido. Para o primeiro administrador usar `ADMIN_BOOTSTRAP_EMAIL` e `ADMIN_BOOTSTRAP_PASSWORD_FILE` com arquivo de segredo restrito. Remover ambos após o provisionamento. `CORS_ALLOWED_ORIGINS` fica vazio para acesso só pelo proxy Web e apps nativos ou contém origens HTTPS exatas. |
| Produção Web | `MOVSEG_RELEASE=true`, `MOVSEG_API_URL` e `MOVSEG_WEB_ORIGIN` como origens HTTPS sem barra final, `MOVSEG_CONTROLADOR`, `MOVSEG_RETENCAO_TEXTO` e `MOVSEG_PRIVACIDADE_EMAIL` reais. Não usar o modo local. Redirecionar HTTP para HTTPS na borda. Conferir certificados, HSTS também na borda e ausência de cache nas respostas privadas. |
| Produção Mobile | `API_URL` HTTPS sem caminho, `PRIVACY_URL` pública com a política e `PRIVACY_CONTACT` com o mesmo e-mail da Web. Android requer `MOVSEG_ANDROID_STORE_FILE`, `MOVSEG_ANDROID_STORE_PASSWORD`, `MOVSEG_ANDROID_KEY_ALIAS` e `MOVSEG_ANDROID_KEY_PASSWORD`. iOS requer equipe, certificados, perfis e Keychain do aplicativo no Xcode. Nunca incluir segredos de assinatura no dart-define. |

Só habilitar `MOVSEG_TRUST_EDGE_IP=true` se a borda substituir X-Real-IP, remover cabeçalhos não confiáveis e impedir acesso direto ao Next. A API aceita esse campo apenas do IP exato configurado em `MOVSEG_PROXY_TRUSTED_ADDRESS`. Sem essa configuração o tráfego oriundo do mesmo proxy compartilha a cota. Os limites são por instância. Em múltiplas réplicas aplicar limites agregados na borda. Para mídia admitir o multipart de 120 MB e o prazo de cinco minutos. Manter volume compartilhado entre réplicas ou restringir a uma instância com persistência.

As métricas opcionais ficam desligadas por padrão. Após aprovação do responsável por privacidade, ativar `NEXT_PUBLIC_MOVSEG_METRICAS=true` no build Web e `MOVSEG_METRICAS=true` no build Mobile. Validar o endpoint administrativo `/actuator/metrics/movseg.cliente`, a prontidão em `/actuator/health/readiness`, logs JSON e correlação via X-Request-Id. Configurar no ambiente o destino de logs e alertas de indisponibilidade, falhas de armazenamento, 5xx, 429 e erros de cliente. Não registrar tokens, cabeçalhos de autorização, coordenadas, códigos das etiquetas ou arquivos.

## Evidência local após as correções

| Verificação | Resultado |
|---|---|
| API | Java 21.0.13, Gradle 9.3.1, bootJar e 11 testes aprovados em cada execução com H2 e PostgreSQL 18.4 isolado. Flyway aplicou V1 a V5, inclusive atualização de base de teste já em V4. A CI usa PostgreSQL 16. |
| JaCoCo no H2 | 1.265 de 1.542 linhas (82,0%) e 290 de 619 ramos (46,8%). A cobertura de ramos ainda deixa cenários sem verificação. |
| Portal | Node 24.24.0, npm ci, ESLint, TypeScript e next build aprovados. Playwright passou nos 21 testes, sete por motor em Chromium, Firefox e WebKit. |
| Acessibilidade | Axe 4.14.1 nas nove rotas visitadas em 360 px, regras wcag2a, wcag2aa e wcag21aa sem violações após corrigir a lista de indicadores. Sem largura excedente em 360, 768 e 1366 px. O teste não certifica toda a WCAG. |
| Configuração Web | Processo Next de produção local respondeu 503 sem configuração. Com origens HTTPS fictícias, confirmou HSTS nas páginas e na API, CSP com nonce e sitemap com a origem configurada. O E2E funcional usou HTTP em loopback. A camada TLS real não foi exercitada. |
| Desempenho | Amostra local de Chromium em 360 px, cache compartilhado entre rotas na mesma sessão. Scripts externos carregados por página entre 139 e 153 KiB de corpo codificado, LCP de 40 a 168 ms e soma de deslocamentos inesperados de 0 a 0,062 em uma passagem. Uma passagem anterior da página inicial registrou LCP de 1.044 ms. Não há percentil de campo ou INP representativo. |
| Aplicativo | Flutter 3.44.3 local, lockfile, analyze, sete testes, build Flutter Web de teste e verificação preliminar de Wasm aprovados. A CI está configurada para Flutter 3.44.8. O build de navegador não valida assinaturas, plugins e permissões nativas. |
| Dependências | npm audit sem avisos. A consulta OSV não retornou avisos para 119 componentes Maven de execução e 100 pacotes hospedados do lockfile Pub. Não cobre a cadeia nativa completa, imagens, SDKs ou vulnerabilidades ainda desconhecidas. |
| Restrições | Windows sem SDK Android e sem Xcode. Novas etapas da CI não executadas remotamente. Sem credenciais de distribuição, dispositivos físicos, configuração real de privacidade, dados de produção ou alertas externos verificados. |

## Checklist automatizado

Executar na raiz em PowerShell com Java 21, Node 24, Flutter e ferramentas PostgreSQL. Os comandos para uma base PostgreSQL abaixo usam a configuração local padrão do compose. Indicar a porta, usuário e senha de um servidor **de teste** caso use outra configuração. Nunca apontar a suíte a dados reais. Cada execução cria bases exclusivas porque os testes inserem dados e marcos imutáveis.

~~~powershell
docker compose up -d --wait postgres
$env:PGHOST = "127.0.0.1"
$env:PGPORT = "5432"
$env:PGUSER = "postgres"
$env:PGPASSWORD = if ($env:POSTGRES_PASSWORD) { $env:POSTGRES_PASSWORD } else { "postgres" }
$execucao = [guid]::NewGuid().ToString("N")
$integracao = "movseg_it_$execucao"
$e2e = "movseg_e2e_$execucao"
createdb.exe $integracao
if ($LASTEXITCODE -ne 0) { throw "Falha ao criar banco de integração" }
createdb.exe $e2e
if ($LASTEXITCODE -ne 0) { throw "Falha ao criar banco E2E" }

Push-Location backend
$env:MOVSEG_TEST_POSTGRES_URL = ""
.\gradlew.bat test bootJar listarPacotesRuntime --rerun-tasks
if ($LASTEXITCODE -ne 0) { throw "Falha em H2" }
$env:MOVSEG_TEST_POSTGRES_URL = "jdbc:postgresql://127.0.0.1:$env:PGPORT/$integracao"
$env:MOVSEG_TEST_POSTGRES_USER = $env:PGUSER
$env:MOVSEG_TEST_POSTGRES_PASSWORD = $env:PGPASSWORD
.\gradlew.bat test --rerun-tasks
if ($LASTEXITCODE -ne 0) { throw "Falha no PostgreSQL" }
Pop-Location
node scripts/auditar-pacotes.mjs

Push-Location web
npm.cmd ci
npm.cmd audit
npm.cmd run lint
npm.cmd run build
npx.cmd playwright install chromium firefox webkit
Pop-Location

$env:DB_URL = "jdbc:postgresql://127.0.0.1:$env:PGPORT/$e2e"
$env:DB_USER = $env:PGUSER
$env:DB_PASSWORD = $env:PGPASSWORD
$env:STORAGE_DIR = "$PWD\.tmp-review\evidencias-$execucao"
$env:SPRING_PROFILES_ACTIVE = "dev"
$env:MOVSEG_DEMO_ENABLED = "true"
$env:MOVSEG_RELEASE = "false"
$env:PORT = "18090"
$env:CI = "true"
$env:MOVSEG_API_URL = "http://127.0.0.1:18090"
$api = Start-Process -FilePath java.exe -ArgumentList "-jar","backend/build/libs/movseg-backend-1.0.0.jar","--server.address=127.0.0.1" -WindowStyle Hidden -PassThru
try {
    curl.exe --retry 30 --retry-delay 2 --retry-connrefused --fail "$env:MOVSEG_API_URL/actuator/health/readiness"
    if ($LASTEXITCODE -ne 0 -or $api.HasExited) { throw "API de teste indisponível" }
    npm.cmd --prefix web run test:e2e -- --workers=3
    if ($LASTEXITCODE -ne 0) { throw "E2E falhou" }
} finally {
    if (!$api.HasExited) { Stop-Process -InputObject $api }
    $env:MOVSEG_DEMO_ENABLED = "false"
}
~~~

Fechar o terminal de teste para descartar as variáveis. O compose atende ao desenvolvimento local. Sem Docker, iniciar o roteiro em PGHOST com um PostgreSQL de teste já disponível. Remover as bases e o armazenamento descartáveis após preservar os relatórios necessários. No Linux, a sequência de integração está em `.github/workflows/verificar-release.yml`.

Em um novo terminal, na raiz do projeto, executar os comandos móveis. Confirmar primeiro que o SDK detecta o dispositivo e que o arquivo de configuração do ambiente não contém segredos expostos ao app.

~~~powershell
Set-Location mobile
flutter doctor -v
flutter pub get --enforce-lockfile
flutter pub outdated
flutter analyze --no-pub
flutter test --no-pub --reporter expanded
flutter build web --release --no-pub --dart-define=API_URL=https://api.example.test --dart-define=PRIVACY_URL=https://portal.example.test/privacidade --dart-define=PRIVACY_CONTACT=qa@example.test
~~~

O comando acima compila um artefato de teste com domínios reservados. Para os binários de loja, configurar as variáveis reais descritas acima e executar dentro de `mobile/`. A geração do IPA exige macOS, Xcode e assinatura.

~~~sh
dart tool/release.dart appbundle
dart tool/release.dart ipa
~~~

## Checklist manual antes de liberar

- [ ] **Infraestrutura**. Validar TLS, redirecionamento, limites e origem no proxy real. Testar bloqueio de origem incorreta e de configuração incompleta, cookies Secure e HttpOnly com SameSite=Lax, ausência de tokens no armazenamento do navegador, Swagger indisponível em prod, métricas restritas e rotação de segredos. Testar indisponibilidade de banco e volume em homologação.
- [ ] **Perfis e fluxo completo**. Criar produto, salvar checklist, gerar etiqueta e conceder unidade à equipe. Usar contas de operador, inspetor e entregador nas sete etapas. Confirmar recusa de usuário alheio à unidade antes e após revogação, inclusive mídia e auditoria. Comparar os dois clientes para aprovação, ressalva, avaria e parecer encerrado. Garantir que o rastreio externo omite arquivos, coordenadas, nomes e observações.
- [ ] **Rede e concorrência**. Repetir com duplo clique, expiração, duas abas, logout, troca de senha, timeout após confirmação, mesma chave com dados diferentes, atualização simultânea de checklist e parecer. Conferir 429, Retry-After, paginação acima de 50 registros, filtros, listas vazias e retorno da última página.
- [ ] **Web**. Navegar com teclado e leitor de tela em navegadores reais, inclusive Safari em iOS. Verificar foco, zoom, contraste de estados, impressão de QR, etiquetas longas, Open Graph, sitemap, robots e noindex das telas privadas. Medir LCP, INP e CLS em dispositivos representativos sob rede lenta, acompanhar percentis por versão e comparar com a versão anterior.
- [ ] **Mobile**. Instalar sobre uma versão com armazenamento v9, sessão e rascunho de foto e vídeo. Confirmar migração e leitura das mídias antes de limpar o aparelho. Testar interrupção da migração, pouco espaço, rotação, encerramento pelo sistema, captura perdida, modo avião e recuperação, troca de usuário e expiração durante prévia. Nenhuma mídia de outro usuário deve aparecer. Conferir teclado, fonte grande, TalkBack, VoiceOver, recortes, gestos, memória após ciclos de vídeo, aparelhos lentos e tamanho dos pacotes.
- [ ] **Lojas e privacidade**. Conferir identificadores e incrementar `version` de `mobile/pubspec.yaml` antes de reutilizar um número de build. Verificar splash, ícones, microfone para vídeos, câmera e seleção de mídia, localização opcional em primeiro plano, recusa das permissões e ausência de pedido de push. Testar distribuição interna com chave de upload e TestFlight. Validar URL pública, responsável, retenção, envio e atendimento do pedido de exclusão. Preencher App Privacy e Segurança dos dados com o comportamento real e os SDKs. Confirmar requisitos de API alvo e SDK vigentes na data de submissão.
- [ ] **Operação**. Validar em produção restrita que logs chegam ao destino, métricas geram alertas e a equipe consegue responder. Definir ferramenta para falhas nativas e política de privacidade antes de contratar ou ativar coleta externa. Exercitar restauração conjunta do PostgreSQL e das evidências.

### Exclusão e retenção

O aplicativo recebe contas de trabalho provisionadas pela organização. A tela de privacidade indica como solicitar exclusão por e-mail e a página pública oferece o link de contato. A equipe deve registrar o pedido, verificar identidade com dados mínimos, revogar sessões e acessos quando aplicável, examinar finalidade e retenção de cada conjunto, eliminar ou anonimizar o que couber e responder com o resultado. Desativar a conta não elimina dados. A aplicação não apaga automaticamente marcos ou evidências. Antes de dados reais, definir com o responsável critérios, prazos, tratamento de backups, cópias locais e procedimento compatível com os registros imutáveis. Se esse processo não puder ser cumprido, manter a liberação bloqueada.

As regras de exclusão ligadas à criação de contas devem ser reavaliadas se o fluxo de cadastro mudar, conforme [Apple](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/) e [Google Play](https://support.google.com/googleplay/android-developer/answer/13327111?hl=pt-BR). Para a avaliação das solicitações e hipóteses de conservação, consultar a [ANPD](https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados-1/direito-dos-titulares). A atualização intermediária do armazenamento segue a [orientação do pacote Flutter](https://pub.dev/packages/flutter_secure_storage). A verificação de avisos usa a [API do OSV](https://google.github.io/osv.dev/post-v1-querybatch/).

## Implantação e recuperação

1. Em cópia autorizada da base, executar `SELECT chain_id, count(*) FROM unidade_movel GROUP BY chain_id HAVING count(*) > 1;`. Qualquer linha impede a V5. Conciliar as referências com a operação antes de migrar. Verificar contas de demonstração e checklists legados. Não renumerar etiquetas automaticamente.
2. Registrar versões e hashes dos artefatos. Fazer backup consistente do banco e do volume e testar restauração. Reservar janela para criação do índice em tabela grande. Implantar a API e o portal juntos, com tráfego restrito até ambos reconhecerem a paginação. Verificar prontidão, login e integridade do histórico antes da distribuição móvel gradual.
3. Se houver perda de acesso, duplicação, divergência de hash, erro persistente de escrita ou aumento anormal de falhas, suspender expansão e escritas afetadas. Preservar evidências e logs. Restaurar o par anterior de API e Web apenas se compatível com o índice único e os consumidores. A API antiga usa identificadores curtos e pode voltar a colidir. Preferir correção progressiva para esse caso. Não desfazer migração aplicada editando o arquivo Flyway.
4. Interromper a distribuição móvel. Não fazer downgrade do armazenamento nem limpar rascunhos. Distribuir correção com número de build superior. Se houver dano a dados, restaurar banco e arquivos juntos em ambiente isolado e reconciliar as gravações posteriores ao backup. Só retomar após verificar acessos, hashes, mídia e contagens.

**Decisão final**. Manter o lançamento público bloqueado até obter as evidências de dispositivos e lojas, processo efetivo de privacidade, validação da infraestrutura e restauração em homologação. Não houve deploy nem envio às lojas.
