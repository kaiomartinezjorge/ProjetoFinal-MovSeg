import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';

import '../models/etapas.dart';
import '../models/movseg_models.dart';
import '../services/api_client.dart';
import '../theme/deepsea_theme.dart';
import '../widgets/route_panel.dart';

class MarcosTimelineScreen extends StatelessWidget {
  const MarcosTimelineScreen({
    super.key,
    required this.timeline,
    required this.api,
    required this.onRegistrarEntrega,
    required this.onAuditarHash,
  });

  final TimelineUnidade timeline;
  final MovSegApiClient api;
  final VoidCallback onRegistrarEntrega;
  final VoidCallback onAuditarHash;

  @override
  Widget build(BuildContext context) {
    final marcos = timeline.marcos;
    final ultima = proximaEtapa(timeline);
    final perfil = api.usuario?.perfil;
    final total = totalEtapasRegistraveis(timeline);
    final concluidaAntes = total < EtapaColeta.values.length;
    final registradas = marcos.map((marco) => marco.etapa).toSet();
    final quantidade = registradas.length;
    final etapaPermitida = ultima != null && ultima.permite(perfil);
    final tema = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        RoutePanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Histórico da unidade',
                style: tema.textTheme.headlineSmall
                    ?.copyWith(color: DeepSeaColors.accent),
              ),
              const SizedBox(height: 6),
              Text(
                '$quantidade de $total etapas registradas',
                style: const TextStyle(color: DeepSeaColors.secondaryContainer),
              ),
              const SizedBox(height: 13),
              Row(
                children: [
                  for (final etapa in EtapaColeta.values.take(total))
                    Expanded(
                      child: Container(
                        margin: EdgeInsets.only(
                          right: etapa.index == total - 1 ? 0 : 4,
                        ),
                        height: 5,
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(3),
                          color: registradas.contains(etapa.codigo)
                              ? DeepSeaColors.clay
                              : DeepSeaColors.glacialBlue.withAlpha(95),
                        ),
                      ),
                    ),
                ],
              ),
              if (ultima != null && !concluidaAntes) ...[
                const SizedBox(height: 12),
                Text(
                  'Próxima etapa · ${ultima.titulo}',
                  style: tema.textTheme.bodyMedium
                      ?.copyWith(color: DeepSeaColors.accent),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          children: [
            if (etapaPermitida)
              FilledButton.icon(
                onPressed: onRegistrarEntrega,
                icon: const Icon(Icons.add_a_photo_outlined),
                label: const Text('Registrar etapa'),
              ),
            OutlinedButton.icon(
              onPressed: onAuditarHash,
              icon: const Icon(Icons.verified_user_outlined),
              label: const Text('Consultar auditoria'),
            ),
          ],
        ),
        if (marcos.isEmpty)
          const Padding(
            padding: EdgeInsets.all(12),
            child: Text('Esta unidade ainda não tem registros.'),
          ),
        for (final marco in marcos.reversed) _Registro(marco: marco, api: api),
      ],
    );
  }
}

class _Registro extends StatelessWidget {
  const _Registro({required this.marco, required this.api});

  final MarcoRastreabilidade marco;
  final MovSegApiClient api;

  @override
  Widget build(BuildContext context) {
    final (descricao, simbolo, cor, fundo) = switch (marco.resultado) {
      'APROVADO' => (
          'Aprovado',
          Icons.check_rounded,
          DeepSeaColors.success,
          DeepSeaColors.successSurface
        ),
      'APROVADO_COM_RESSALVA' => (
          'Com ressalva',
          Icons.info_outline_rounded,
          DeepSeaColors.copper,
          DeepSeaColors.alertSurface
        ),
      'REPROVADO' => (
          'Reprovado',
          Icons.report_problem_outlined,
          DeepSeaColors.error,
          DeepSeaColors.errorSurface
        ),
      _ => (
          marco.resultado,
          Icons.info_outline_rounded,
          DeepSeaColors.onSurfaceVariant,
          DeepSeaColors.surfaceLow
        ),
    };
    final tema = Theme.of(context);
    final data = DateTime.tryParse(marco.registradoEm)?.toLocal();
    final horario = data == null
        ? marco.registradoEm
        : '${data.day.toString().padLeft(2, '0')}/'
            '${data.month.toString().padLeft(2, '0')}/${data.year}';
    final hora = data == null
        ? ''
        : MaterialLocalizations.of(context).formatTimeOfDay(
            TimeOfDay.fromDateTime(data),
            alwaysUse24HourFormat: true,
          );

    return Card(
      margin: const EdgeInsets.only(top: 8),
      child: ExpansionTile(
        leading: Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            color: fundo,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(simbolo, color: cor, size: 21),
        ),
        title:
            Text(rotuloEtapa(marco.etapa), style: tema.textTheme.titleMedium),
        subtitle: Text(hora.isEmpty
            ? '$descricao · $horario'
            : '$descricao · $horario às $hora'),
        childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        expandedCrossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Registrado por ${marco.responsavelNome}'),
          if (marco.localDescricao?.isNotEmpty ?? false)
            Text(marco.localDescricao!),
          if (marco.observacoes?.isNotEmpty ?? false)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(marco.observacoes!),
            ),
          for (final evidencia in marco.evidencias)
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: _Evidencia(evidencia: evidencia, api: api),
            ),
        ],
      ),
    );
  }
}

class _Evidencia extends StatelessWidget {
  const _Evidencia({required this.evidencia, required this.api});

  final EvidenciaMidia evidencia;
  final MovSegApiClient api;

  @override
  Widget build(BuildContext context) {
    final foto = evidencia.mimeType.startsWith('image/');
    final legenda = evidencia.legenda ??
        (foto
            ? 'Evidência fotográfica'
            : evidencia.isVideo
                ? 'Vídeo'
                : 'Documento');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (evidencia.mimeType == 'image/svg+xml')
          const Text('Ilustração de demonstração')
        else if (foto)
          ClipRRect(
            borderRadius: BorderRadius.circular(10),
            child: Image.network(
              '${MovSegApiClient.baseUrl}${evidencia.urlConteudo}',
              headers: api.headersEvidencia,
              width: double.infinity,
              height: 165,
              fit: BoxFit.cover,
              semanticLabel: legenda,
              errorBuilder: (_, __, ___) => const SizedBox(
                height: 56,
                child: Center(child: Text('Prévia indisponível')),
              ),
            ),
          )
        else if (evidencia.isVideo && !kIsWeb)
          _VideoProtegido(api: api, evidencia: evidencia, legenda: legenda),
        const SizedBox(height: 4),
        Text(legenda),
      ],
    );
  }
}

class _VideoProtegido extends StatefulWidget {
  const _VideoProtegido(
      {required this.api, required this.evidencia, required this.legenda});

  final MovSegApiClient api;
  final EvidenciaMidia evidencia;
  final String legenda;

  @override
  State<_VideoProtegido> createState() => _VideoProtegidoState();
}

class _VideoProtegidoState extends State<_VideoProtegido> {
  VideoPlayerController? _player;
  bool _carregando = false;
  bool _falha = false;

  Future<void> _abrir() async {
    setState(() {
      _carregando = true;
      _falha = false;
    });
    try {
      final headers = await widget.api.prepararMidia();
      if (!mounted) return;
      final player = VideoPlayerController.networkUrl(
        Uri.parse(MovSegApiClient.baseUrl + widget.evidencia.urlConteudo),
        httpHeaders: headers,
      );
      _player = player;
      await player.initialize().timeout(const Duration(seconds: 20));
      if (mounted) {
        player.addListener(_atualizar);
        await player.play();
      }
    } catch (_) {
      await _player?.dispose();
      _player = null;
      _falha = true;
    } finally {
      if (mounted) setState(() => _carregando = false);
    }
  }

  void _atualizar() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _player?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final player = _player;
    if (_carregando) {
      return const LinearProgressIndicator(semanticsLabel: 'Carregando vídeo');
    }
    if (player == null || player.value.hasError) {
      return TextButton.icon(
        onPressed: () async {
          await _player?.dispose();
          if (mounted) await _abrir();
        },
        icon: const Icon(Icons.play_circle_outline),
        label: Text(_falha || player?.value.hasError == true
            ? 'Vídeo indisponível. Tentar novamente'
            : 'Reproduzir vídeo'),
      );
    }
    return Column(
      children: [
        Semantics(
          label: widget.legenda,
          child: AspectRatio(
              aspectRatio: player.value.aspectRatio,
              child: VideoPlayer(player)),
        ),
        VideoProgressIndicator(player, allowScrubbing: true),
        IconButton(
          tooltip: player.value.isPlaying ? 'Pausar vídeo' : 'Reproduzir vídeo',
          icon: Icon(player.value.isPlaying ? Icons.pause : Icons.play_arrow),
          onPressed: () =>
              player.value.isPlaying ? player.pause() : player.play(),
        ),
      ],
    );
  }
}
