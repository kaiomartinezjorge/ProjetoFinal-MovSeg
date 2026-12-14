package br.com.movseg.service;

import br.com.movseg.domain.entity.*;
import br.com.movseg.domain.enums.StatusUnidade;
import br.com.movseg.domain.repository.*;
import br.com.movseg.dto.CatalogoDtos;
import br.com.movseg.dto.OcorrenciaDtos;
import br.com.movseg.dto.RastreabilidadeDtos;
import br.com.movseg.exception.ApiException;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class UnidadeMovelService {

    private final UnidadeMovelRepository unidadeRepository;
    private final MarcoRastreabilidadeRepository marcoRepository;
    private final OcorrenciaAvariaRepository ocorrenciaRepository;
    private final ProdutoService produtoService;
    private final CryptoLedgerService cryptoService;
    private final UsuarioRepository usuarioRepository;

    public UnidadeMovelService(
            UnidadeMovelRepository unidadeRepository,
            MarcoRastreabilidadeRepository marcoRepository,
            OcorrenciaAvariaRepository ocorrenciaRepository,
            ProdutoService produtoService,
            CryptoLedgerService cryptoService, UsuarioRepository usuarioRepository
    ) {
        this.unidadeRepository = unidadeRepository;
        this.marcoRepository = marcoRepository;
        this.ocorrenciaRepository = ocorrenciaRepository;
        this.produtoService = produtoService;
        this.cryptoService = cryptoService;
        this.usuarioRepository = usuarioRepository;
    }

    @Transactional(readOnly = true)
    public List<CatalogoDtos.UnidadeResumoResponse> listar(String busca, StatusUnidade status, int pagina, int tamanho) {
        var usuario = EscopoUnidades.usuarioAtual();
        var unidades = unidadeRepository.filtrar(busca == null ? "" : busca.trim(), status,
                EscopoUnidades.filtro(usuario), PageRequest.of(pagina, tamanho));
        if (unidades.isEmpty()) return List.of();
        var contagens = new java.util.HashMap<UUID, MarcoRastreabilidadeRepository.Contagem>();
        marcoRepository.contarPorUnidade(unidades.stream().map(UnidadeMovel::getId).toList())
                .forEach(contagem -> contagens.put(contagem.getUnidadeId(), contagem));
        return unidades.stream()
                .map(unidade -> {
                    var contagem = contagens.get(unidade.getId());
                    return toResumoDto(unidade, contagem == null ? 0 : (int) contagem.getMarcos(),
                            contagem == null ? 0 : (int) contagem.getEvidencias(), null);
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public UnidadeMovel buscarEntidade(UUID id) {
        return unidadeRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Unidade de móvel não encontrada."));
    }

    @Transactional(readOnly = true)
    public RastreabilidadeDtos.TimelineUnidadeResponse buscarTimeline(UUID id) {
        UnidadeMovel u = buscarEntidade(id);
        EscopoUnidades.exigir(u, EscopoUnidades.usuarioAtual());
        return montarTimeline(u);
    }

    @Transactional(readOnly = true)
    public RastreabilidadeDtos.TimelineUnidadeResponse buscarPorIdentificador(String codigo) {
        String termo = codigo.trim();
        var usuario = EscopoUnidades.usuarioAtual();
        var qr = unidadeRepository.findByCodigoQrIgnoreCase(termo).filter(u -> EscopoUnidades.podeAcessar(u, usuario));
        var serie = unidadeRepository.findByNumeroSerieIgnoreCase(termo).filter(u -> EscopoUnidades.podeAcessar(u, usuario));
        if (qr.isPresent() || serie.isPresent()) {
            if (qr.isPresent() && serie.isPresent() && !qr.get().getId().equals(serie.get().getId())) {
                throw new ApiException(HttpStatus.CONFLICT, "Código ambíguo. Selecione a unidade na lista de pedidos.");
            }
            return montarTimeline(qr.orElseGet(serie::get));
        }

        List<UnidadeMovel> encontradas = unidadeRepository.buscarPorLoteOuOrdem(termo,
                EscopoUnidades.filtro(usuario), PageRequest.of(0, 2));
        if (encontradas.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Nenhuma unidade encontrada para o código informado.");
        }
        if (encontradas.size() > 1) {
            throw new ApiException(HttpStatus.CONFLICT, "Este pedido ou lote possui mais de um móvel. Use o QR ou número de série da unidade.");
        }
        return montarTimeline(encontradas.getFirst());
    }

    @Transactional(readOnly = true)
    public RastreabilidadeDtos.PublicoRastreioResponse buscarPassaportePublico(String codigoQr) {
        UnidadeMovel u = unidadeRepository.findByCodigoQrIgnoreCase(codigoQr.trim())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Passaporte não localizado."));

        List<MarcoRastreabilidade> marcos = marcoRepository.findByUnidadeMovelIdOrderByRegistradoEmAsc(u.getId());
        var auditoria = cryptoService.verificarCadeia(u, marcos);

        return new RastreabilidadeDtos.PublicoRastreioResponse(
                u.getCodigoQr(),
                u.getProduto().getNome(),
                u.getStatusAtual().name(),
                auditoria.cadeiaIntegra(),
                marcos.stream()
                        .map(m -> new RastreabilidadeDtos.MarcoPublicoResponse(
                                m.getEtapa(), m.getEtapa().getOrdem(), m.getResultado(), m.getRegistradoEm()))
                        .toList()
        );
    }

    @Transactional
    public CatalogoDtos.UnidadeResumoResponse criar(CatalogoDtos.CriarUnidadeRequest req) {
        if (unidadeRepository.findByNumeroSerieIgnoreCase(req.numeroSerie().trim()).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "Número de série já cadastrado.");
        }
        Produto produto = produtoService.buscarEntidade(req.produtoId());
        UnidadeMovel u = new UnidadeMovel();
        u.setProduto(produto);
        u.setNumeroSerie(req.numeroSerie().trim().toUpperCase(Locale.ROOT));
        u.setLoteFabricacao(req.loteFabricacao().trim().toUpperCase(Locale.ROOT));
        u.setOrdemProducao(req.ordemProducao().trim().toUpperCase(Locale.ROOT));
        String qr = (req.codigoQr() != null && !req.codigoQr().isBlank())
                ? req.codigoQr().trim().toUpperCase(Locale.ROOT)
                : "MOV-SEC-" + UUID.randomUUID().toString().toUpperCase(Locale.ROOT);
        if (unidadeRepository.findByCodigoQrIgnoreCase(qr).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "Código QR já cadastrado.");
        }
        u.setCodigoQr(qr);
        u.setChainId("#MOV-" + UUID.randomUUID().toString().replace("-", "").toUpperCase(Locale.ROOT));
        u.setTransportadora(req.transportadora());
        u.setDestinoCidade(req.destinoCidade());
        u.setClienteDestinatario(req.clienteDestinatario());
        u.setStatusAtual(StatusUnidade.EM_FABRICACAO);
        u.getUsuariosAutorizados().add(EscopoUnidades.usuarioAtual().getId());
        return toResumoDto(unidadeRepository.save(u));
    }

    @Transactional
    public void alterarAcesso(UUID unidadeId, UUID usuarioId, boolean conceder) {
        var unidade = unidadeRepository.buscarParaAtualizacao(unidadeId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Unidade não encontrada."));
        if (conceder) {
            if (usuarioRepository.findById(usuarioId).filter(Usuario::isAtivo).isEmpty()) {
                throw new ApiException(HttpStatus.NOT_FOUND, "Usuário ativo não encontrado.");
            }
            unidade.getUsuariosAutorizados().add(usuarioId);
        } else {
            unidade.getUsuariosAutorizados().remove(usuarioId);
        }
    }

    @Transactional(readOnly = true)
    public RastreabilidadeDtos.AuditoriaLedgerResponse revalidarLedger(UUID unidadeId) {
        UnidadeMovel u = buscarEntidade(unidadeId);
        EscopoUnidades.exigir(u, EscopoUnidades.usuarioAtual());
        List<MarcoRastreabilidade> marcos = marcoRepository.findByUnidadeMovelIdOrderByRegistradoEmAsc(u.getId());
        return cryptoService.verificarCadeia(u, marcos);
    }

    private RastreabilidadeDtos.TimelineUnidadeResponse montarTimeline(UnidadeMovel u) {
        List<MarcoRastreabilidade> marcos = marcoRepository.findByUnidadeMovelIdOrderByRegistradoEmAsc(u.getId());
        var auditoria = cryptoService.verificarCadeia(u, marcos);
        List<OcorrenciaDtos.OcorrenciaResponse> ocorrencias = ocorrenciaRepository
                .findByUnidadeMovelIdOrderByAbertoEmDesc(u.getId())
                .stream()
                .map(OcorrenciaAvariaService::toDto)
                .toList();
        return new RastreabilidadeDtos.TimelineUnidadeResponse(
                toResumoDto(u, marcos, auditoria.cadeiaIntegra()),
                auditoria,
                marcos.stream().map(this::toMarcoDto).toList(),
                ocorrencias
        );
    }

    public CatalogoDtos.UnidadeResumoResponse toResumoDto(UnidadeMovel u) {
        List<MarcoRastreabilidade> marcos = marcoRepository.findByUnidadeMovelIdOrderByRegistradoEmAsc(u.getId());
        var auditoria = cryptoService.verificarCadeia(u, marcos);
        return toResumoDto(u, marcos, auditoria.cadeiaIntegra());
    }

    private CatalogoDtos.UnidadeResumoResponse toResumoDto(UnidadeMovel u, List<MarcoRastreabilidade> marcos, boolean integra) {
        int evidencias = marcos.stream().mapToInt(m -> m.getEvidencias().size()).sum();
        return toResumoDto(u, marcos.size(), evidencias, integra);
    }

    private CatalogoDtos.UnidadeResumoResponse toResumoDto(UnidadeMovel u, int marcos, int evidencias, Boolean integra) {
        return new CatalogoDtos.UnidadeResumoResponse(
                u.getId(),
                u.getNumeroSerie(),
                u.getLoteFabricacao(),
                u.getOrdemProducao(),
                u.getCodigoQr(),
                u.getChainId(),
                u.getTransportadora(),
                u.getDestinoCidade(),
                u.getClienteDestinatario(),
                u.getStatusAtual(),
                marcos,
                evidencias,
                integra,
                produtoService.toDto(u.getProduto()),
                u.getCreatedAt()
        );
    }

    public RastreabilidadeDtos.MarcoResponse toMarcoDto(MarcoRastreabilidade m) {
        List<RastreabilidadeDtos.EvidenciaResponse> evs = m.getEvidencias().stream()
                .map(e -> new RastreabilidadeDtos.EvidenciaResponse(
                        e.getId(),
                        e.getStorageKey(),
                        e.getHashSha256(),
                        e.getTipoEvidencia(),
                        e.getMimeType(),
                        e.getTamanhoBytes(),
                        e.getLegenda(),
                        e.getDuracaoSegundos(),
                        "/api/v1/evidencias/" + e.getId() + "/conteudo",
                        e.getUploadedEm()
                ))
                .toList();

        return new RastreabilidadeDtos.MarcoResponse(
                m.getId(),
                m.getEtapa(),
                m.getEtapa().getOrdem(),
                m.getResultado(),
                m.getLocalDescricao(),
                m.getObservacoes(),
                m.getChecklistMetadados(),
                m.getLatitude(),
                m.getLongitude(),
                m.getHashBloco(),
                m.getHashIntegridadeAnterior(),
                m.getResponsavel().getNome(),
                m.getResponsavel().getMatriculaOuClientId(),
                m.getResponsavel().getPerfil().name(),
                m.getRegistradoEm(),
                evs
        );
    }

}
