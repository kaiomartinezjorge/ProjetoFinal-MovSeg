package br.com.movseg.domain.repository;

import br.com.movseg.domain.entity.SessaoUsuario;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface SessaoUsuarioRepository extends JpaRepository<SessaoUsuario, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM SessaoUsuario s WHERE s.id = :id")
    Optional<SessaoUsuario> bloquear(@Param("id") UUID id);

    @Query("""
        SELECT u FROM SessaoUsuario s JOIN s.usuario u
        WHERE s.id = :sessao AND u.id = :usuario AND u.ativo = true AND s.expiraEm > :agora
        """)
    Optional<br.com.movseg.domain.entity.Usuario> autenticar(@Param("sessao") UUID sessao,
                                                           @Param("usuario") UUID usuario,
                                                           @Param("agora") Instant agora);

    @Modifying
    @Query("DELETE FROM SessaoUsuario s WHERE s.usuario.id = :usuario")
    void revogarDoUsuario(@Param("usuario") UUID usuario);

    @Modifying
    @Query("DELETE FROM SessaoUsuario s WHERE s.expiraEm <= :agora")
    void removerExpiradas(@Param("agora") Instant agora);
}
