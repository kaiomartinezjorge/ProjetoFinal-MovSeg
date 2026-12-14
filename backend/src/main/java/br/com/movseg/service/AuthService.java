package br.com.movseg.service;

import br.com.movseg.config.JwtService;
import br.com.movseg.config.DataSeeder;
import br.com.movseg.domain.entity.Usuario;
import br.com.movseg.domain.entity.SessaoUsuario;
import br.com.movseg.domain.repository.SessaoUsuarioRepository;
import br.com.movseg.domain.repository.UsuarioRepository;
import br.com.movseg.dto.AuthDtos;
import br.com.movseg.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.scheduling.annotation.Scheduled;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class AuthService {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final SessaoUsuarioRepository sessoes;
    private final SecureRandom aleatorio = new SecureRandom();
    private final String senhaFicticia;
    private static final Duration DURACAO_SESSAO = Duration.ofDays(7);

    @org.springframework.beans.factory.annotation.Value("${movseg.demo.enabled:false}")
    private boolean demonstracao;

    public boolean usaSenhaDemonstracao(Usuario usuario) {
        return passwordEncoder.matches(DataSeeder.SENHA_DEMO, usuario.getSenhaHash());
    }

    public AuthService(UsuarioRepository usuarioRepository, PasswordEncoder passwordEncoder, JwtService jwtService,
                       SessaoUsuarioRepository sessoes) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.sessoes = sessoes;
        this.senhaFicticia = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @Transactional
    public AuthDtos.LoginResponse autenticar(AuthDtos.LoginRequest req) {
        // Só materializar o usuário sob bloqueio, após eventuais trocas de senha concorrentes.
        Usuario usuario = usuarioRepository.idPorEmail(req.login().trim())
                .or(() -> usuarioRepository.idPorMatricula(req.login().trim()))
                .flatMap(usuarioRepository::bloquear)
                .orElse(null);

        if ((!demonstracao && DataSeeder.SENHA_DEMO.equals(req.senha())) || !senhaValida(req.senha())
                || !passwordEncoder.matches(req.senha(), usuario == null ? senhaFicticia : usuario.getSenhaHash())
                || usuario == null || !usuario.isAtivo()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Credenciais inválidas.");
        }
        return emitir(new SessaoUsuario(usuario, Instant.now().plus(DURACAO_SESSAO)));
    }

    @Transactional
    public AuthDtos.LoginResponse renovar(String refresh) {
        return emitir(buscarRefresh(refresh));
    }

    @Transactional
    public void sair(String refresh) {
        sessoes.delete(buscarRefresh(refresh));
    }

    @Scheduled(fixedDelay = 3600000)
    @Transactional
    public void limparSessoesExpiradas() {
        sessoes.removerExpiradas(Instant.now());
    }

    private SessaoUsuario buscarRefresh(String token) {
        var invalido = new ApiException(HttpStatus.UNAUTHORIZED, "Sessão expirada.");
        if (token.length() != 80 || token.charAt(36) != '.') throw invalido;
        final UUID id;
        try {
            id = UUID.fromString(token.substring(0, 36));
        } catch (IllegalArgumentException e) {
            throw invalido;
        }
        var sessao = sessoes.bloquear(id).orElseThrow(() -> invalido);
        if (!sessao.getExpiraEm().isAfter(Instant.now()) || !sessao.getUsuario().isAtivo()
                || !MessageDigest.isEqual(sessao.getRefreshHash().getBytes(StandardCharsets.US_ASCII),
                        digerir(token).getBytes(StandardCharsets.US_ASCII))) {
            throw invalido;
        }
        return sessao;
    }

    private AuthDtos.LoginResponse emitir(SessaoUsuario sessao) {
        byte[] bytes = new byte[32];
        aleatorio.nextBytes(bytes);
        var refresh = sessao.getId() + "." + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        sessao.setRefreshHash(digerir(refresh));
        sessoes.save(sessao);
        var usuario = sessao.getUsuario();
        return new AuthDtos.LoginResponse(jwtService.gerarToken(usuario, sessao.getId()), "Bearer",
                toDto(usuario), refresh, Duration.between(Instant.now(), sessao.getExpiraEm()).toSeconds());
    }

    private String digerir(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.US_ASCII)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @Transactional
    public AuthDtos.UsuarioResponse criarUsuario(AuthDtos.CriarUsuarioRequest req) {
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        String matricula = req.matriculaOuClientId().trim();
        if (usuarioRepository.findByEmailIgnoreCase(email).isPresent()
                || usuarioRepository.findByMatriculaOuClientId(matricula).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "E-mail ou matrícula já cadastrados.");
        }
        var usuario = new Usuario();
        usuario.setEmail(email);
        usuario.setNome(req.nome().trim());
        usuario.setMatriculaOuClientId(matricula);
        usuario.setPerfil(req.perfil());
        usuario.setTerminalOuVeiculo(req.terminalOuVeiculo());
        usuario.setSenhaHash(codificarSenha(req.senha()));
        usuario.setAtivo(true);
        return toDto(usuarioRepository.saveAndFlush(usuario));
    }

    @Transactional
    public void trocarSenha(UUID id, String senha) {
        buscarUsuario(id).setSenhaHash(codificarSenha(senha));
        sessoes.revogarDoUsuario(id);
    }

    @Transactional
    public void trocarMinhaSenha(UUID id, AuthDtos.TrocarMinhaSenhaRequest req) {
        var usuario = buscarUsuario(id);
        if (!senhaValida(req.senhaAtual()) || !passwordEncoder.matches(req.senhaAtual(), usuario.getSenhaHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Senha atual inválida.");
        }
        usuario.setSenhaHash(codificarSenha(req.senha()));
        sessoes.revogarDoUsuario(id);
    }

    @Transactional
    public void alterarStatus(UUID id, boolean ativo) {
        if (!ativo && id.equals(EscopoUnidades.usuarioAtual().getId())) {
            throw new ApiException(HttpStatus.CONFLICT, "Outra conta administradora deve executar a desativação.");
        }
        var usuario = buscarUsuario(id);
        if (ativo && !demonstracao && usaSenhaDemonstracao(usuario)) {
            throw new ApiException(HttpStatus.CONFLICT, "Troque a senha de demonstração antes de ativar a conta.");
        }
        usuario.setAtivo(ativo);
        if (!ativo) sessoes.revogarDoUsuario(id);
    }

    private Usuario buscarUsuario(UUID id) {
        return usuarioRepository.bloquear(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Usuário não encontrado."));
    }

    private boolean senhaValida(String senha) {
        return senha.getBytes(StandardCharsets.UTF_8).length <= 72;
    }

    private String codificarSenha(String senha) {
        if (senha.isBlank() || senha.length() < 12 || !senhaValida(senha)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Use uma senha de pelo menos 12 caracteres e até 72 bytes.");
        }
        return passwordEncoder.encode(senha);
    }

    public List<AuthDtos.UsuarioResponse> listarUsuarios(int pagina, int tamanho) {
        return usuarioRepository.findAll(PageRequest.of(pagina, tamanho, Sort.by("nome", "id")))
                .stream().map(this::toDto).toList();
    }

    public AuthDtos.UsuarioResponse toDto(Usuario u) {
        return new AuthDtos.UsuarioResponse(
                u.getId(),
                u.getMatriculaOuClientId(),
                u.getNome(),
                u.getEmail(),
                u.getPerfil(),
                u.getTerminalOuVeiculo(),
                u.isAtivo()
        );
    }
}
