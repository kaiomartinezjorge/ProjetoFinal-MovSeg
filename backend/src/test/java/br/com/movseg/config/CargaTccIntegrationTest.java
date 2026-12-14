package br.com.movseg.config;

import br.com.movseg.domain.enums.PerfilUsuario;
import br.com.movseg.domain.repository.*;
import br.com.movseg.service.CryptoLedgerService;
import br.com.movseg.service.StorageService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.IOException;
import java.nio.file.Files;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@ActiveProfiles({"prod", "test"})
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:tcc;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH",
        "spring.datasource.password=teste-h2",
        "movseg.cors.allowed-origins=",
        "movseg.demo.enabled=false",
        "movseg.tcc.enabled=true",
        "ADMIN_BOOTSTRAP_EMAIL=responsavel@example.test"
})
class CargaTccIntegrationTest {
    private static final String SENHA_ADMIN = UUID.randomUUID().toString();
    private static final String SENHA_ENTREGA = UUID.randomUUID().toString();

    @DynamicPropertySource
    static void configuracao(DynamicPropertyRegistry props) throws IOException {
        var arquivo = Files.createTempFile("movseg-tcc-", ".tmp");
        arquivo.toFile().deleteOnExit();
        Files.writeString(arquivo, SENHA_ADMIN);
        props.add("ADMIN_BOOTSTRAP_PASSWORD_FILE", arquivo::toString);
        props.add("MOVSEG_TCC_ENTREGADOR_PASSWORD", () -> SENHA_ENTREGA);
        props.add("movseg.jwt.secret", () -> SENHA_ADMIN + SENHA_ENTREGA);
    }

    @Autowired DataSeeder carga;
    @Autowired UsuarioRepository usuarios;
    @Autowired ProdutoRepository produtos;
    @Autowired UnidadeMovelRepository unidades;
    @Autowired MarcoRastreabilidadeRepository marcos;
    @Autowired EvidenciaMidiaRepository evidencias;
    @Autowired OcorrenciaAvariaRepository ocorrencias;
    @Autowired PasswordEncoder encoder;
    @Autowired CryptoLedgerService crypto;
    @Autowired StorageService storage;

    @Test
    void preservaContasEHistoricosAoReiniciar() throws IOException {
        var admin = usuarios.findByEmailIgnoreCase("responsavel@example.test").orElseThrow();
        var rack = unidades.findByCodigoQrIgnoreCase("MOV-SEC-5520-RK").orElseThrow();
        carga.run();

        assertThat(usuarios.count()).isEqualTo(5);
        assertThat(usuarios.findById(admin.getId()).orElseThrow().getSenhaHash()).isEqualTo(admin.getSenhaHash());
        assertThat(encoder.matches(SENHA_ADMIN, admin.getSenhaHash())).isTrue();
        assertThat(usuarios.findAll()).filteredOn(u -> u.isAtivo())
                .extracting(u -> u.getPerfil()).containsExactlyInAnyOrder(PerfilUsuario.ADMIN, PerfilUsuario.ENTREGADOR);
        var entregador = usuarios.findByMatriculaOuClientId("#MOT-0994").orElseThrow();
        assertThat(encoder.matches(SENHA_ENTREGA, entregador.getSenhaHash())).isTrue();
        assertThat(encoder.matches(DataSeeder.SENHA_DEMO, entregador.getSenhaHash())).isFalse();
        assertThat(produtos.count()).isEqualTo(2);
        assertThat(unidades.count()).isEqualTo(2);
        assertThat(ocorrencias.count()).isOne();
        assertThat(marcos.count()).isEqualTo(11);
        assertThat(marcos.findByUnidadeMovelIdOrderByRegistradoEmAsc(rack.getId())).hasSize(6);
        assertThat(evidencias.count()).isEqualTo(11);
        for (var ev : evidencias.findAll()) {
            assertThat(crypto.calcularSha256Hex(storage.carregar(ev.getStorageKey()))).isEqualTo(ev.getHashSha256());
        }
    }
}
