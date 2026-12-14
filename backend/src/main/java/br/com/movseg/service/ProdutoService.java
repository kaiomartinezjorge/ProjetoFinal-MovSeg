package br.com.movseg.service;

import br.com.movseg.domain.entity.Produto;
import br.com.movseg.domain.repository.ProdutoRepository;
import br.com.movseg.dto.CatalogoDtos;
import br.com.movseg.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.HashSet;
import java.util.Locale;
import java.util.UUID;

@Service
public class ProdutoService {

    private final ProdutoRepository produtoRepository;

    public ProdutoService(ProdutoRepository produtoRepository) {
        this.produtoRepository = produtoRepository;
    }

    public List<CatalogoDtos.ProdutoResponse> listar(int pagina, int tamanho) {
        return produtoRepository.findAll(PageRequest.of(pagina, tamanho, Sort.by("createdAt", "id").descending()))
                .stream().map(this::toDto).toList();
    }

    public Produto buscarEntidade(UUID id) {
        return produtoRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Produto não encontrado."));
    }

    @Transactional
    public CatalogoDtos.ProdutoResponse criar(CatalogoDtos.CriarProdutoRequest req) {
        String sku = req.sku().trim().toUpperCase(Locale.ROOT);
        if (produtoRepository.existsBySku(sku)) {
            throw new ApiException(HttpStatus.CONFLICT, "Já existe um produto com o SKU " + req.sku());
        }
        Produto p = new Produto();
        p.setSku(sku);
        p.setNome(req.nome().trim());
        p.setLinhaProducao(req.linhaProducao().trim());
        p.setEspecificacoesTecnicas(req.especificacoesTecnicas() != null
                ? req.especificacoesTecnicas() : new LinkedHashMap<>());
        p.setChecklistPadrao(validarChecklist(req.checklistPadrao()));
        return toDto(produtoRepository.save(p));
    }

    @Transactional
    public CatalogoDtos.ProdutoResponse atualizarChecklist(UUID id, CatalogoDtos.AtualizarChecklistProdutoRequest req) {
        Produto p = buscarEntidade(id);
        p.setChecklistPadrao(validarChecklist(req.checklistPadrao()));
        return toDto(produtoRepository.save(p));
    }

    private List<Map<String, Object>> validarChecklist(List<Map<String, Object>> itens) {
        var resultado = new ArrayList<Map<String, Object>>();
        if (itens == null) return resultado;
        var codigos = new HashSet<String>();
        var limites = Map.of("codigo", 60, "categoria", 100, "item", 500, "criterio", 500);
        for (var item : itens) {
            if (item == null || !item.keySet().equals(limites.keySet())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Informe código, categoria, item e critério do checklist.");
            }
            var normalizado = new LinkedHashMap<String, Object>();
            for (var campo : limites.entrySet()) {
                if (!(item.get(campo.getKey()) instanceof String texto)
                        || texto.isBlank() || texto.length() > campo.getValue()) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Campo inválido no checklist: " + campo.getKey());
                }
                normalizado.put(campo.getKey(), texto.strip());
            }
            if (!codigos.add(normalizado.get("codigo").toString().toUpperCase(Locale.ROOT))) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Código repetido no checklist.");
            }
            resultado.add(normalizado);
        }
        return resultado;
    }

    public CatalogoDtos.ProdutoResponse toDto(Produto p) {
        return new CatalogoDtos.ProdutoResponse(
                p.getId(),
                p.getSku(),
                p.getNome(),
                p.getLinhaProducao(),
                p.getEspecificacoesTecnicas(),
                p.getChecklistPadrao(),
                p.getCreatedAt()
        );
    }
}
