package br.com.movseg.service;

import br.com.movseg.domain.enums.EtapaRastreabilidade;
import br.com.movseg.domain.enums.StatusOcorrencia;
import br.com.movseg.domain.enums.StatusUnidade;
import br.com.movseg.domain.repository.EvidenciaMidiaRepository;
import br.com.movseg.domain.repository.MarcoRastreabilidadeRepository;
import br.com.movseg.domain.repository.OcorrenciaAvariaRepository;
import br.com.movseg.domain.repository.UnidadeMovelRepository;
import br.com.movseg.dto.DashboardDtos;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
public class DashboardService {

    private final UnidadeMovelRepository unidadeRepository;
    private final MarcoRastreabilidadeRepository marcoRepository;
    private final EvidenciaMidiaRepository evidenciaRepository;
    private final OcorrenciaAvariaRepository ocorrenciaRepository;

    public DashboardService(
            UnidadeMovelRepository unidadeRepository,
            MarcoRastreabilidadeRepository marcoRepository,
            EvidenciaMidiaRepository evidenciaRepository,
            OcorrenciaAvariaRepository ocorrenciaRepository
    ) {
        this.unidadeRepository = unidadeRepository;
        this.marcoRepository = marcoRepository;
        this.evidenciaRepository = evidenciaRepository;
        this.ocorrenciaRepository = ocorrenciaRepository;
    }

    @Transactional(readOnly = true)
    public DashboardDtos.IndicadoresResponse gerarIndicadores() {
        long totalUnidades = unidadeRepository.count();
        long avariadas = unidadeRepository.countByStatusAtual(StatusUnidade.AVARIADO);
        long emTransporte = unidadeRepository.countByStatusAtual(StatusUnidade.EM_TRANSPORTE)
                + unidadeRepository.countByStatusAtual(StatusUnidade.EM_RECEBIMENTO);
        long entregues = unidadeRepository.contarEntregas(StatusUnidade.ENTREGUE, EtapaRastreabilidade.POS_ENTREGA);
        long intactas = totalUnidades - avariadas;

        long ocAbertas = ocorrenciaRepository.countByStatusChamado(StatusOcorrencia.ABERTO);
        long ocAnalise = ocorrenciaRepository.countByStatusChamado(StatusOcorrencia.EM_ANALISE);

        double taxaIntegridade = totalUnidades == 0 ? 100.0
                : Math.round(((double) intactas / totalUnidades) * 10000.0) / 100.0;

        var principais = PageRequest.of(0, 30);
        var porOrigem = contagens(ocorrenciaRepository.contarPorOrigem(principais));
        var porLinha = contagens(ocorrenciaRepository.contarPorLinha(principais));
        var porTransportadora = contagens(unidadeRepository.contarPorTransportadora(principais));
        var porTipoAvaria = contagens(ocorrenciaRepository.contarPorTipo(principais));
        var avariasPorCliente = contagens(ocorrenciaRepository.contarPorCliente(principais));
        var avariasPorTransportadora = contagens(ocorrenciaRepository.contarPorTransportadora(principais));

        List<Map<String, Object>> ultimosEventos = marcoRepository.findTop15ByOrderByRegistradoEmDesc()
                .stream()
                .map(m -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("marcoId", m.getId());
                    item.put("codigoQr", m.getUnidadeMovel().getCodigoQr());
                    item.put("etapa", m.getEtapa().name());
                    item.put("resultado", m.getResultado().name());
                    item.put("responsavel", m.getResponsavel().getNome());
                    item.put("hashBloco", m.getHashBloco());
                    item.put("registradoEm", m.getRegistradoEm());
                    return item;
                })
                .toList();

        return new DashboardDtos.IndicadoresResponse(
                totalUnidades,
                intactas,
                emTransporte,
                entregues,
                avariadas,
                ocAbertas,
                ocAnalise,
                marcoRepository.count(),
                evidenciaRepository.count(),
                taxaIntegridade,
                porOrigem,
                porLinha,
                porTransportadora,
                porTipoAvaria,
                avariasPorCliente,
                avariasPorTransportadora,
                ultimosEventos
        );
    }

    private List<DashboardDtos.ContagemItem> contagens(List<UnidadeMovelRepository.ContagemGrupo> grupos) {
        return grupos.stream().map(e -> new DashboardDtos.ContagemItem(e.getNome(), e.getTotal()))
                .toList();
    }
}
