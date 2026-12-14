package br.com.movseg.domain.repository;

import br.com.movseg.domain.entity.Usuario;
import br.com.movseg.domain.enums.PerfilUsuario;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface UsuarioRepository extends JpaRepository<Usuario, UUID> {
    Optional<Usuario> findByEmailIgnoreCase(String email);
    Optional<Usuario> findByMatriculaOuClientId(String matriculaOuClientId);
    boolean existsByAtivoTrueAndPerfil(PerfilUsuario perfil);

    @Query("SELECT u.id FROM Usuario u WHERE LOWER(u.email) = LOWER(:login)")
    Optional<UUID> idPorEmail(@Param("login") String login);

    @Query("SELECT u.id FROM Usuario u WHERE u.matriculaOuClientId = :login")
    Optional<UUID> idPorMatricula(@Param("login") String login);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM Usuario u WHERE u.id = :id")
    Optional<Usuario> bloquear(@Param("id") UUID id);
}
