package br.com.movseg.dto;

import br.com.movseg.domain.enums.PerfilUsuario;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public final class AuthDtos {
    private AuthDtos() {}

    public record LoginRequest(
            @NotBlank(message = "E-mail ou matrícula é obrigatório")
            @Size(max = 160) String login,
            @NotBlank(message = "Senha é obrigatória")
            @Size(max = 72) String senha
    ) {}

    public record UsuarioResponse(
            UUID id,
            String matriculaOuClientId,
            String nome,
            String email,
            PerfilUsuario perfil,
            String terminalOuVeiculo,
            boolean ativo
    ) {}

    public record LoginResponse(
            String token,
            String tipo,
            UsuarioResponse usuario,
            String refreshToken,
            long refreshExpiresIn
    ) {}

    public record RenovarRequest(@NotBlank @Size(max = 90) String refreshToken) {}

    public record CriarUsuarioRequest(
            @NotBlank @Size(max = 60) String matriculaOuClientId,
            @NotBlank @Size(max = 120) String nome,
            @NotBlank @Email @Size(max = 160) String email,
            @NotNull PerfilUsuario perfil,
            @Size(max = 100) String terminalOuVeiculo,
            @NotBlank @Size(min = 12, max = 72) String senha) {}

    public record TrocarSenhaRequest(@NotBlank @Size(min = 12, max = 72) String senha) {}
    public record TrocarMinhaSenhaRequest(@NotBlank @Size(max = 72) String senhaAtual,
                                        @NotBlank @Size(min = 12, max = 72) String senha) {}
    public record AlterarStatusRequest(@NotNull Boolean ativo) {}
}
