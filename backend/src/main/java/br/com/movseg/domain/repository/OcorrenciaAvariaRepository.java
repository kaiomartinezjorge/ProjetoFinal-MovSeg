package br.com.movseg.domain.repository;

import br.com.movseg.domain.entity.OcorrenciaAvaria;
import br.com.movseg.domain.enums.StatusOcorrencia;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface OcorrenciaAvariaRepository extends JpaRepository<OcorrenciaAvaria, UUID> {
    List<OcorrenciaAvaria> findAllByOrderByAbertoEmDesc();
    List<OcorrenciaAvaria> findByStatusChamadoOrderByAbertoEmDesc(StatusOcorrencia statusChamado);
    List<OcorrenciaAvaria> findByUnidadeMovelIdOrderByAbertoEmDesc(UUID unidadeMovelId);

    @Query("""
        SELECT o FROM OcorrenciaAvaria o
        WHERE (:status IS NULL OR o.statusChamado = :status)
          AND (:usuarioId IS NULL OR :usuarioId MEMBER OF o.unidadeMovel.usuariosAutorizados)
        ORDER BY o.abertoEm DESC, o.id DESC
        """)
    List<OcorrenciaAvaria> listarComEscopo(@Param("status") StatusOcorrencia status, @Param("usuarioId") UUID usuarioId);

    long countByStatusChamado(StatusOcorrencia statusChamado);

    @Query("""
        SELECT CASE WHEN o.parecerTecnico IS NULL OR TRIM(o.parecerTecnico) = ''
            THEN 'SEM_PARECER' ELSE CAST(o.etapaResponsavelApurada AS string) END AS nome, COUNT(o) AS total
        FROM OcorrenciaAvaria o GROUP BY 1 ORDER BY 2 DESC, 1
        """)
    List<UnidadeMovelRepository.ContagemGrupo> contarPorOrigem(Pageable pagina);

    @Query("""
        SELECT o.unidadeMovel.produto.linhaProducao AS nome, COUNT(o) AS total
        FROM OcorrenciaAvaria o GROUP BY 1 ORDER BY 2 DESC, 1
        """)
    List<UnidadeMovelRepository.ContagemGrupo> contarPorLinha(Pageable pagina);

    @Query("""
        SELECT o.tipoAvaria AS nome, COUNT(o) AS total FROM OcorrenciaAvaria o
        GROUP BY 1 ORDER BY 2 DESC, 1
        """)
    List<UnidadeMovelRepository.ContagemGrupo> contarPorTipo(Pageable pagina);

    @Query("""
        SELECT TRIM(o.unidadeMovel.clienteDestinatario) AS nome, COUNT(o) AS total
        FROM OcorrenciaAvaria o WHERE TRIM(o.unidadeMovel.clienteDestinatario) <> ''
        GROUP BY 1 ORDER BY 2 DESC, 1
        """)
    List<UnidadeMovelRepository.ContagemGrupo> contarPorCliente(Pageable pagina);

    @Query("""
        SELECT CASE WHEN o.unidadeMovel.transportadora IS NULL OR TRIM(o.unidadeMovel.transportadora) = ''
            THEN 'Não informada' ELSE TRIM(o.unidadeMovel.transportadora) END AS nome, COUNT(o) AS total
        FROM OcorrenciaAvaria o GROUP BY 1 ORDER BY 2 DESC, 1
        """)
    List<UnidadeMovelRepository.ContagemGrupo> contarPorTransportadora(Pageable pagina);
}
