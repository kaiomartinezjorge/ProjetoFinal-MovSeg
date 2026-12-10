package br.com.movseg.dto;

import br.com.movseg.domain.enums.StatusUnidade;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class CatalogoDtos {
    private CatalogoDtos() {}

    public record CriarProdutoRequest(
            @NotBlank @Size(max = 60) String sku,
            @NotBlank @Size(max = 160) String nome,
            @NotBlank @Size(max = 100) String linhaProducao,
            @Size(max = 64) Map<String, Object> especificacoesTecnicas,
            @Size(max = 50) List<Map<String, Object>> checklistPadrao
    ) {}

    public record AtualizarChecklistProdutoRequest(
            @NotNull @Size(max = 50) List<Map<String, Object>> checklistPadrao
    ) {}

    public record ProdutoResponse(
            UUID id,
            String sku,
            String nome,
            String linhaProducao,
            Map<String, Object> especificacoesTecnicas,
            List<Map<String, Object>> checklistPadrao,
            Instant createdAt
    ) {}

    public record CriarUnidadeRequest(
            @NotNull UUID produtoId,
            @NotBlank @Size(max = 80) String numeroSerie,
            @NotBlank @Size(max = 60) String loteFabricacao,
            @NotBlank @Size(max = 60) String ordemProducao,
            @Size(max = 80) String codigoQr,
            @Size(max = 120) String transportadora,
            @Size(max = 120) String destinoCidade,
            @Size(max = 160) String clienteDestinatario
    ) {}

    public record UnidadeResumoResponse(
            UUID id,
            String numeroSerie,
            String loteFabricacao,
            String ordemProducao,
            String codigoQr,
            String chainId,
            String transportadora,
            String destinoCidade,
            String clienteDestinatario,
            StatusUnidade statusAtual,
            int totalMarcos,
            int totalEvidencias,
            Boolean cadeiaIntegra,
            ProdutoResponse produto,
            Instant createdAt
    ) {}
}
