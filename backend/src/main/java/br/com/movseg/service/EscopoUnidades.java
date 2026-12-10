package br.com.movseg.service;

import br.com.movseg.domain.entity.UnidadeMovel;
import br.com.movseg.domain.entity.Usuario;
import br.com.movseg.domain.enums.PerfilUsuario;
import br.com.movseg.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.UUID;

final class EscopoUnidades {
    private EscopoUnidades() {}

    static Usuario usuarioAtual() {
        var autenticacao = SecurityContextHolder.getContext().getAuthentication();
        if (autenticacao != null && autenticacao.getPrincipal() instanceof Usuario usuario && usuario.isAtivo()) {
            return usuario;
        }
        throw new ApiException(HttpStatus.UNAUTHORIZED, "Sessão necessária.");
    }

    static boolean acessoGlobal(Usuario usuario) {
        return usuario.getPerfil() == PerfilUsuario.ADMIN || usuario.getPerfil() == PerfilUsuario.SUPERVISOR_QUALIDADE;
    }

    static UUID filtro(Usuario usuario) {
        return acessoGlobal(usuario) ? null : usuario.getId();
    }

    static boolean podeAcessar(UnidadeMovel unidade, Usuario usuario) {
        return acessoGlobal(usuario) || unidade.getUsuariosAutorizados().contains(usuario.getId());
    }

    static void exigir(UnidadeMovel unidade, Usuario usuario) {
        if (!podeAcessar(unidade, usuario)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Unidade não encontrada.");
        }
    }
}
