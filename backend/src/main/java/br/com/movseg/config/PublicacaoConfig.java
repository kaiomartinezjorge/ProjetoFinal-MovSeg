package br.com.movseg.config;

import br.com.movseg.domain.enums.PerfilUsuario;
import br.com.movseg.domain.repository.UsuarioRepository;
import br.com.movseg.dto.AuthDtos;
import br.com.movseg.service.AuthService;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;

@Component
@Profile("prod")
@Order(0)
final class PublicacaoConfig implements ApplicationRunner {
    private final Environment ambiente;
    private final UsuarioRepository usuarios;
    private final AuthService auth;

    PublicacaoConfig(Environment ambiente, UsuarioRepository usuarios, AuthService auth) {
        this.ambiente = ambiente;
        this.usuarios = usuarios;
        this.auth = auth;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        String senhaBanco = ambiente.getProperty("spring.datasource.password", "");
        if (ambiente.getProperty("movseg.jwt.secret", "").strip().length() < 43
                || ambiente.getProperty("movseg.demo.enabled", Boolean.class, false)
                || senhaBanco.isBlank() || "postgres".equals(senhaBanco)
                || ambiente.getProperty("movseg.storage.root-dir", "").isBlank()) {
            throw new IllegalStateException("Configure segredos próprios e desative a demonstração em produção.");
        }
        for (String origem : ambiente.getProperty("movseg.cors.allowed-origins", "").split(",")) {
            if (origem.isBlank()) continue;
            URI uri = URI.create(origem.trim());
            if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null
                    || !uri.getPath().isEmpty() || uri.getRawQuery() != null || uri.getRawFragment() != null) {
                throw new IllegalStateException("Configure somente origens HTTPS exatas em produção.");
            }
        }
        for (String matricula : java.util.List.of("#ML-9942", "#MOT-0994", "#CQ-1082", "#OP-4410", "#EM-2051")) {
            if (usuarios.findByMatriculaOuClientId(matricula)
                    .filter(u -> u.isAtivo() && auth.usaSenhaDemonstracao(u)).isPresent()) {
                throw new IllegalStateException("Desative as contas de demonstração ou substitua suas senhas antes da publicação.");
            }
        }
        if (usuarios.existsByAtivoTrueAndPerfil(PerfilUsuario.ADMIN)) return;
        String email = ambiente.getProperty("ADMIN_BOOTSTRAP_EMAIL", "").trim();
        String arquivo = ambiente.getProperty("ADMIN_BOOTSTRAP_PASSWORD_FILE", "").trim();
        if (!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+") || email.length() > 160 || arquivo.isEmpty()) {
            throw new IllegalStateException("Provisione um administrador por ADMIN_BOOTSTRAP_EMAIL e ADMIN_BOOTSTRAP_PASSWORD_FILE.");
        }
        auth.criarUsuario(new AuthDtos.CriarUsuarioRequest("ADMIN-INICIAL", "Administração MovSeg",
                email, PerfilUsuario.ADMIN, null, Files.readString(Path.of(arquivo)).stripTrailing()));
    }
}
