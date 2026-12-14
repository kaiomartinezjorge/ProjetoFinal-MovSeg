package br.com.movseg.controller;

import br.com.movseg.domain.entity.Usuario;
import br.com.movseg.dto.AuthDtos;
import br.com.movseg.service.AuthService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import org.springframework.http.ResponseEntity;
import org.springframework.http.CacheControl;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ResponseEntity<AuthDtos.LoginResponse> login(@Valid @RequestBody AuthDtos.LoginRequest req) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(authService.autenticar(req));
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthDtos.LoginResponse> refresh(@Valid @RequestBody AuthDtos.RenovarRequest req) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(authService.renovar(req.refreshToken()));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@Valid @RequestBody AuthDtos.RenovarRequest req) {
        authService.sair(req.refreshToken());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public ResponseEntity<AuthDtos.UsuarioResponse> me(@AuthenticationPrincipal Usuario usuario) {
        return ResponseEntity.ok(authService.toDto(usuario));
    }

    @GetMapping("/usuarios")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPERVISOR_QUALIDADE')")
    public ResponseEntity<List<AuthDtos.UsuarioResponse>> listarUsuarios(
            @RequestParam(defaultValue = "0") @Min(0) @Max(100000) int pagina,
            @RequestParam(defaultValue = "50") @Min(1) @Max(100) int tamanho) {
        return ResponseEntity.ok(authService.listarUsuarios(pagina, tamanho));
    }

    @PostMapping("/usuarios")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<AuthDtos.UsuarioResponse> criarUsuario(@Valid @RequestBody AuthDtos.CriarUsuarioRequest req) {
        return ResponseEntity.status(201).body(authService.criarUsuario(req));
    }

    @PutMapping("/usuarios/{id}/senha")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> trocarSenha(@PathVariable UUID id, @Valid @RequestBody AuthDtos.TrocarSenhaRequest req) {
        authService.trocarSenha(id, req.senha());
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/usuarios/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> alterarStatus(@PathVariable UUID id, @Valid @RequestBody AuthDtos.AlterarStatusRequest req) {
        authService.alterarStatus(id, req.ativo());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/me/senha")
    public ResponseEntity<Void> trocarMinhaSenha(@AuthenticationPrincipal Usuario usuario,
                                                @Valid @RequestBody AuthDtos.TrocarMinhaSenhaRequest req) {
        authService.trocarMinhaSenha(usuario.getId(), req);
        return ResponseEntity.noContent().build();
    }
}
