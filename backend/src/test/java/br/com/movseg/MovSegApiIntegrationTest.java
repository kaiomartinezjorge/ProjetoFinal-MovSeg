package br.com.movseg;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;
import java.util.Map;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class MovSegApiIntegrationTest {

    @DynamicPropertySource
    static void bancoDeTeste(DynamicPropertyRegistry propriedades) {
        String url = System.getenv("MOVSEG_TEST_POSTGRES_URL");
        if (url == null || url.isBlank()) return;
        propriedades.add("spring.datasource.url", () -> url);
        propriedades.add("spring.datasource.username", () -> System.getenv("MOVSEG_TEST_POSTGRES_USER"));
        propriedades.add("spring.datasource.password", () -> System.getenv("MOVSEG_TEST_POSTGRES_PASSWORD"));
        propriedades.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
        propriedades.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
        propriedades.add("spring.jpa.properties.hibernate.dialect", () -> "org.hibernate.dialect.PostgreSQLDialect");
        propriedades.add("spring.flyway.enabled", () -> true);
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String login(String email, String senha) throws Exception {
        return iniciarSessao(email, senha).get("token").asText();
    }

    private com.fasterxml.jackson.databind.JsonNode iniciarSessao(String email, String senha) throws Exception {
        String body = objectMapper.writeValueAsString(
                java.util.Map.of("login", email, "senha", senha));
        String resp = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(resp);
    }

    @Test
    @Order(7)
    void aceitaApenasMetricasConhecidasEAutenticadas() throws Exception {
        String rota = "/api/v1/dashboard/metricas";
        String corpo = "{\"evento\":\"LCP\",\"valor\":100}";
        mockMvc.perform(post(rota).contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isUnauthorized());
        String token = "Bearer " + login("operador@movseg.com.br", "MovSeg@2026");
        mockMvc.perform(post(rota).header("Authorization", token).contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isNoContent());
        mockMvc.perform(post(rota).header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                .content(corpo.replace("LCP", "OUTRO"))).andExpect(status().isBadRequest());
    }

    @Test
    @Order(6)
    void geraIdentificadoresDistintosParaUnidadesDoMesmoLote() throws Exception {
        String admin = "Bearer " + login("admin@movseg.com.br", "MovSeg@2026");
        var produto = objectMapper.readTree(mockMvc.perform(get("/api/v1/produtos")
                .header("Authorization", admin)).andReturn().getResponse().getContentAsString()).get(0).path("id").asText();
        var ids = new java.util.HashSet<String>();
        for (String serie : java.util.List.of("QA-RF03-1", "QA-RF03-2")) {
            var unidade = objectMapper.readTree(mockMvc.perform(post("/api/v1/unidades")
                    .header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of("produtoId", produto, "numeroSerie", serie,
                            "loteFabricacao", "LOTE", "ordemProducao", "OP-03"))))
                    .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
            String cadeia = unidade.path("chainId").asText();
            org.junit.jupiter.api.Assertions.assertTrue(cadeia.matches("#MOV-[A-F0-9]{32}"));
            org.junit.jupiter.api.Assertions.assertTrue(ids.add(cadeia));
        }
    }

    @Test
    @Order(5)
    void deveValidarChecklistPermissoesEPaginacao() throws Exception {
        String admin = "Bearer " + login("admin@movseg.com.br", "MovSeg@2026");
        String operador = "Bearer " + login("operador@movseg.com.br", "MovSeg@2026");
        for (var recurso : java.util.List.of("produtos", "unidades", "auth/usuarios", "ocorrencias")) {
            mockMvc.perform(get("/api/v1/" + recurso + "?pagina=-1").header("Authorization", admin))
                    .andExpect(status().isBadRequest());
            mockMvc.perform(get("/api/v1/" + recurso + "?tamanho=1").header("Authorization", admin))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
        }
        var produtos = objectMapper.readTree(mockMvc.perform(get("/api/v1/produtos")
                        .header("Authorization", admin)).andReturn().getResponse().getContentAsString());
        String rota = "/api/v1/produtos/" + produtos.get(0).path("id").asText() + "/checklist";
        var item = Map.of("codigo", "CH1", "item", "Peças", "categoria", "Controle", "criterio", "Sem danos");
        for (var lista : java.util.List.of(java.util.List.of(item, item), java.util.List.of(Map.of("item", 1)))) {
            mockMvc.perform(put(rota).header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of("checklistPadrao", lista))))
                    .andExpect(status().isBadRequest());
        }
        String corpo = objectMapper.writeValueAsString(Map.of("checklistPadrao", java.util.List.of(item)));
        mockMvc.perform(put(rota).header("Authorization", operador).contentType(MediaType.APPLICATION_JSON)
                .content(corpo)).andExpect(status().isForbidden());
        mockMvc.perform(put(rota).header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
                .content(corpo)).andExpect(status().isOk()).andExpect(jsonPath("$.checklistPadrao[0].codigo").value("CH1"));
    }

    @Test
    @Order(4)
    void deveConcederERevogarAcessoEEncerrarSessao() throws Exception {
        String admin = "Bearer " + login("admin@movseg.com.br", "MovSeg@2026");
        var conta = objectMapper.readTree(mockMvc.perform(post("/api/v1/auth/usuarios")
                .header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("nome", "Conta de QA",
                        "email", "qa-campo@example.test", "matriculaOuClientId", "QA-CAMPO",
                        "senha", "Acesso-teste-9012", "perfil", "ENTREGADOR"))))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
        var sessao = iniciarSessao("qa-campo@example.test", "Acesso-teste-9012");
        String acesso = "Bearer " + sessao.get("token").asText();
        String refresh = objectMapper.writeValueAsString(Map.of("refreshToken", sessao.get("refreshToken").asText()));
        var timeline = objectMapper.readTree(mockMvc.perform(get("/api/v1/unidades/codigo/MOV-SEC-8893-XP")
                .header("Authorization", admin)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
        var unidade = timeline.path("unidade").path("id").asText();
        var evidencia = timeline.path("marcos").get(0).path("evidencias").get(0).path("urlConteudo").asText();
        var vinculo = "/api/v1/unidades/" + unidade + "/acessos/" + conta.get("id").asText();
        mockMvc.perform(get("/api/v1/unidades").header("Authorization", acesso))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(get("/api/v1/unidades/" + unidade + "/timeline").header("Authorization", acesso))
                .andExpect(status().isNotFound());
        mockMvc.perform(get(evidencia).header("Authorization", acesso)).andExpect(status().isNotFound());
        mockMvc.perform(put(vinculo).header("Authorization", admin)).andExpect(status().isNoContent());
        mockMvc.perform(get(evidencia).header("Authorization", acesso)).andExpect(status().isOk());
        mockMvc.perform(delete(vinculo).header("Authorization", admin)).andExpect(status().isNoContent());
        mockMvc.perform(get(evidencia).header("Authorization", acesso)).andExpect(status().isNotFound());

        var renovada = objectMapper.readTree(mockMvc.perform(post("/api/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON).content(refresh)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON).content(refresh))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/auth/logout").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", renovada.get("refreshToken").asText()))))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", acesso)).andExpect(status().isUnauthorized());
    }

    @Test
    @Order(1)
    void deveConsultarPassaportePublicoComLgpdELedgerIntegro() throws Exception {
        mockMvc.perform(get("/api/v1/publico/rastreio/MOV-SEC-8893-XP"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cadeiaIntegra").value(true))
                .andExpect(jsonPath("$.marcos.length()").value(5))
                .andExpect(jsonPath("$.clienteMascarado").doesNotExist())
                .andExpect(jsonPath("$.numeroSerie").doesNotExist())
                .andExpect(jsonPath("$.marcos[0].responsavelNome").doesNotExist())
                .andExpect(jsonPath("$.marcos[0].latitude").doesNotExist())
                .andExpect(jsonPath("$.marcos[0].checklistMetadados").doesNotExist())
                .andExpect(jsonPath("$.marcos[0].evidencias").doesNotExist());

        mockMvc.perform(get("/api/v1/publico/rastreio/MATOS-LOPES-2025-BR-9842"))
                .andExpect(status().isNotFound());
    }

    @Test
    @Order(2)
    void deveSepararResponsabilidadesAdminVsEntregadorERegistrarVideoEntrega() throws Exception {
        String adminToken = login("admin@movseg.com.br", "MovSeg@2026");
        String entregadorToken = login("entregador@movseg.com.br", "MovSeg@2026");

        // Admin consulta dashboard
        mockMvc.perform(get("/api/v1/dashboard/indicadores")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUnidades").value(2))
                .andExpect(jsonPath("$.unidadesEntregues").value(0))
                .andExpect(jsonPath("$.avariasPorOrigem[0].chave").value("SEM_PARECER"))
                .andExpect(jsonPath("$.avariasPorCliente[0].total").value(1))
                .andExpect(jsonPath("$.avariasPorTransportadora[0].chave").value("Expresso Mantiqueira"));

        mockMvc.perform(get("/api/v1/unidades").param("busca", "OP-2025-4410")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        // Busca unidade MOV-SEC-8893-XP
        String timelineJson = mockMvc.perform(get("/api/v1/unidades/codigo/MOV-SEC-8893-XP")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        var timeline = objectMapper.readTree(timelineJson);
        String unidadeId = timeline.get("unidade").get("id").asText();
        String urlIlustracaoDemo = timeline.at("/marcos/0/evidencias/0/urlConteudo").asText();
        mockMvc.perform(get(urlIlustracaoDemo).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("CNC &amp; Minifix")));

        // Admin não pode registrar etapa de RECEBIMENTO (exclusivo de Entregador via mobile)
        String payloadRecebimento = """
                {
                  "etapa": "RECEBIMENTO",
                  "resultado": "APROVADO",
                  "localDescricao": "Destino",
                  "latitude": -20.123456789,
                  "longitude": -41.234567890,
                  "checklistMetadados": {"b": true, "a": {"z": false, "x": 10}},
                  "houveAvaria": false
                }
                """;
        mockMvc.perform(post("/api/v1/unidades/" + unidadeId + "/marcos")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payloadRecebimento))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/unidades/" + unidadeId + "/marcos")
                        .header("Authorization", "Bearer " + entregadorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payloadRecebimento))
                .andExpect(status().isBadRequest());

        // A chegada exige evidência e antecede o encerramento da entrega.
        MockMultipartFile dados = new MockMultipartFile(
                "dados", "", MediaType.APPLICATION_JSON_VALUE,
                payloadRecebimento.getBytes(StandardCharsets.UTF_8));
        var bytesImagem = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(32, 32, java.awt.image.BufferedImage.TYPE_INT_RGB),
                "jpeg", bytesImagem);
        MockMultipartFile foto = new MockMultipartFile("arquivos", "entrega.jpg", "image/jpeg", bytesImagem.toByteArray());
        byte[] bytesVideo;
        try (var origem = getClass().getResourceAsStream("/evidencias/vistoria.mp4")) {
            bytesVideo = java.util.Objects.requireNonNull(origem).readAllBytes();
        }
        MockMultipartFile video = new MockMultipartFile(
                "arquivos", "vistoria.mp4", "video/mp4", bytesVideo);
        MockMultipartFile posEntrega = new MockMultipartFile("dados", "", MediaType.APPLICATION_JSON_VALUE,
                payloadRecebimento.replace("RECEBIMENTO", "POS_ENTREGA").getBytes(StandardCharsets.UTF_8));

        mockMvc.perform(multipart("/api/v1/unidades/" + unidadeId + "/marcos-com-evidencias")
                        .file(posEntrega).file(foto)
                        .header("Authorization", "Bearer " + entregadorToken))
                .andExpect(status().isConflict());

        mockMvc.perform(multipart("/api/v1/unidades/" + unidadeId + "/marcos-com-evidencias")
                        .file(dados).file(new MockMultipartFile("arquivos", "invalido.jpg", "image/jpeg", new byte[]{0, 1}))
                        .header("Authorization", "Bearer " + entregadorToken))
                .andExpect(status().isUnsupportedMediaType());

        String operacao = java.util.UUID.randomUUID().toString();
        String registro = mockMvc.perform(multipart("/api/v1/unidades/" + unidadeId + "/marcos-com-evidencias")
                        .file(dados)
                        .file(foto)
                        .file(video)
                        .param("tipos", "FOTO_ENTREGA", "VIDEO_ENTREGA")
                        .param("legendas", "Foto na residência", "Vídeo vistoria final")
                        .header("Idempotency-Key", operacao)
                        .header("Authorization", "Bearer " + entregadorToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.etapa").value("RECEBIMENTO"))
                .andExpect(jsonPath("$.evidencias.length()").value(2))
                .andReturn().getResponse().getContentAsString();

        mockMvc.perform(multipart("/api/v1/unidades/" + unidadeId + "/marcos-com-evidencias")
                        .file(dados).file(foto).file(video)
                        .param("tipos", "FOTO_ENTREGA", "VIDEO_ENTREGA")
                        .param("legendas", "Foto na residência", "Vídeo vistoria final")
                        .header("Idempotency-Key", operacao)
                        .header("Authorization", "Bearer " + entregadorToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(objectMapper.readTree(registro).get("id").asText()));

        String urlFoto = objectMapper.readTree(registro).get("evidencias").get(0).get("urlConteudo").asText();
        mockMvc.perform(get(urlFoto)).andExpect(status().is4xxClientError());
        mockMvc.perform(get(urlFoto).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(content().bytes(foto.getBytes()));

        mockMvc.perform(get("/api/v1/unidades/" + unidadeId + "/timeline")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unidade.statusAtual").value("EM_RECEBIMENTO"));

        mockMvc.perform(multipart("/api/v1/unidades/" + unidadeId + "/marcos-com-evidencias")
                        .file(dados).file(foto)
                        .header("Authorization", "Bearer " + entregadorToken))
                .andExpect(status().isConflict());

        mockMvc.perform(multipart("/api/v1/unidades/" + unidadeId + "/marcos-com-evidencias")
                        .file(posEntrega).file(foto)
                        .header("Authorization", "Bearer " + entregadorToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.etapa").value("POS_ENTREGA"))
                .andExpect(jsonPath("$.ordemEtapa").value(7));

        // Os blocos novos preservam a verificação dos marcos anteriores.
        mockMvc.perform(post("/api/v1/unidades/" + unidadeId + "/revalidar-ledger")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cadeiaIntegra").value(true))
                .andExpect(jsonPath("$.totalMarcos").value(7));

        mockMvc.perform(get("/api/v1/dashboard/indicadores")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unidadesEntregues").value(1));
    }

    @Test
    @Order(3)
    void deveEvitarAssociacaoDeOcorrenciaAoMovelErrado() throws Exception {
        String token = login("admin@movseg.com.br", "MovSeg@2026");
        String authorization = "Bearer " + token;
        String original = mockMvc.perform(get("/api/v1/unidades/codigo/MOV-SEC-8893-XP")
                        .header("Authorization", authorization))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        var timeline = objectMapper.readTree(original);
        var unidade = timeline.get("unidade");

        String criada = mockMvc.perform(post("/api/v1/unidades")
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "produtoId", unidade.get("produto").get("id").asText(),
                                "numeroSerie", "TESTE-ITEM-DOIS",
                                "loteFabricacao", unidade.get("loteFabricacao").asText(),
                                "ordemProducao", unidade.get("ordemProducao").asText()))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String novaUnidadeId = objectMapper.readTree(criada).get("id").asText();

        mockMvc.perform(get("/api/v1/unidades/codigo/OP-2025-4410").header("Authorization", authorization))
                .andExpect(status().isConflict());
        mockMvc.perform(get("/api/v1/unidades").param("busca", "OP-2025-4410").header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        mockMvc.perform(post("/api/v1/ocorrencias")
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "unidadeMovelId", novaUnidadeId,
                                "marcoDeteccaoId", timeline.get("marcos").get(0).get("id").asText(),
                                "tipoAvaria", "Quina danificada",
                                "descricaoAvaria", "Registro vinculado ao código incorreto"))))
                .andExpect(status().isBadRequest());
    }
}
