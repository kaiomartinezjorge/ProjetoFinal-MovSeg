package br.com.movseg.config;

import br.com.movseg.domain.repository.SessaoUsuarioRepository;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.UUID;
import java.time.Instant;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final SessaoUsuarioRepository sessoes;

    public JwtAuthenticationFilter(JwtService jwtService, SessaoUsuarioRepository sessoes) {
        this.jwtService = jwtService;
        this.sessoes = sessoes;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7).trim();
            try {
                var claims = jwtService.extrairClaims(token);
                if (claims.getId() != null && claims.getSubject() != null
                        && SecurityContextHolder.getContext().getAuthentication() == null) {
                    sessoes.autenticar(UUID.fromString(claims.getId()), UUID.fromString(claims.getSubject()), Instant.now())
                            .ifPresent(usuario -> {
                            var auth = new UsernamePasswordAuthenticationToken(
                                    usuario,
                                    null,
                                    List.of(new SimpleGrantedAuthority("ROLE_" + usuario.getPerfil().name()))
                            );
                            SecurityContextHolder.getContext().setAuthentication(auth);
                    });
                }
            } catch (JwtException | IllegalArgumentException ignored) {
                // Token inválido ou expirado: segue sem autenticação para ser barrado pelo SecurityFilterChain
            }
        }
        filterChain.doFilter(request, response);
    }
}
