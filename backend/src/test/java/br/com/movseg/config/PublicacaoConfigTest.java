package br.com.movseg.config;

import br.com.movseg.domain.entity.Usuario;
import br.com.movseg.domain.enums.PerfilUsuario;
import br.com.movseg.domain.repository.UsuarioRepository;
import br.com.movseg.service.AuthService;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PublicacaoConfigTest {
    @Test
    void recusaBaseComCredencialPublicadaMesmoComAdministrador() {
        var env = new MockEnvironment().withProperty("movseg.jwt.secret", "a".repeat(45))
                .withProperty("spring.datasource.password", "banco-teste")
                .withProperty("movseg.storage.root-dir", "build/test-storage");
        var repo = mock(UsuarioRepository.class);
        var encoder = new BCryptPasswordEncoder(4);
        var auth = new AuthService(repo, encoder, null, null);
        var config = new PublicacaoConfig(env, repo, auth);
        var demo = new Usuario();
        demo.setSenhaHash(encoder.encode(DataSeeder.SENHA_DEMO));
        when(repo.existsByAtivoTrueAndPerfil(PerfilUsuario.ADMIN)).thenReturn(true);
        when(repo.findByMatriculaOuClientId("#EM-2051")).thenReturn(Optional.of(demo));
        assertThrows(IllegalStateException.class, () -> config.run(null));
        demo.setAtivo(false);
        assertDoesNotThrow(() -> config.run(null));
        demo.setAtivo(true);
        demo.setSenhaHash(encoder.encode("outra-senha-de-teste"));
        assertDoesNotThrow(() -> config.run(null));
        env.setProperty("movseg.jwt.secret", " ".repeat(64));
        assertThrows(IllegalStateException.class, () -> config.run(null));
    }
}
