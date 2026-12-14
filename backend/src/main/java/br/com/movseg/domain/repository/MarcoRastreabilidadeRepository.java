package br.com.movseg.domain.repository;

import br.com.movseg.domain.entity.MarcoRastreabilidade;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MarcoRastreabilidadeRepository extends JpaRepository<MarcoRastreabilidade, UUID> {
    @EntityGraph(attributePaths = {"responsavel", "evidencias"})
    List<MarcoRastreabilidade> findByUnidadeMovelIdOrderByRegistradoEmAsc(UUID unidadeMovelId);
    @EntityGraph(attributePaths = {"responsavel", "unidadeMovel"})
    List<MarcoRastreabilidade> findTop15ByOrderByRegistradoEmDesc();
    Optional<MarcoRastreabilidade> findByUnidadeMovelIdAndOperacaoId(UUID unidadeId, UUID operacaoId);

    interface Contagem {
        UUID getUnidadeId();
        long getMarcos();
        long getEvidencias();
    }

    @Query("""
        SELECT m.unidadeMovel.id AS unidadeId, COUNT(DISTINCT m.id) AS marcos, COUNT(e.id) AS evidencias
        FROM MarcoRastreabilidade m LEFT JOIN m.evidencias e
        WHERE m.unidadeMovel.id IN :ids GROUP BY m.unidadeMovel.id
        """)
    List<Contagem> contarPorUnidade(@Param("ids") List<UUID> ids);
}
