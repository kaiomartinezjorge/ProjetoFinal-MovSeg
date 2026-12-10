import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../models/etapas.dart';
import '../models/movseg_models.dart';
import '../services/api_client.dart';
import '../theme/deepsea_theme.dart';
import '../widgets/route_panel.dart';

class AuditoriaHashScreen extends StatefulWidget {
  final MovSegApiClient api;
  final TimelineUnidade timeline;

  const AuditoriaHashScreen({
    super.key,
    required this.api,
    required this.timeline,
  });

  @override
  State<AuditoriaHashScreen> createState() => _AuditoriaHashScreenState();
}

class _AuditoriaHashScreenState extends State<AuditoriaHashScreen> {
  late AuditoriaLedger _auditoria;
  bool _revalidando = false;

  @override
  void initState() {
    super.initState();
    _auditoria = widget.timeline.auditoria;
  }

  @override
  void didUpdateWidget(covariant AuditoriaHashScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.timeline != oldWidget.timeline) {
      _auditoria = widget.timeline.auditoria;
    }
  }

  Future<void> _revalidar() async {
    setState(() => _revalidando = true);
    try {
      final nova = await widget.api.revalidarLedger(widget.timeline.unidade.id);
      if (mounted) setState(() => _auditoria = nova);
    } catch (erro) {
      if (mounted) {
        final mensagem = erro.toString().replaceFirst('Exception: ', '');
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(mensagem)),
        );
      }
    } finally {
      if (mounted) setState(() => _revalidando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final temRegistros = _auditoria.totalMarcos > 0;
    final totalEtapas = totalEtapasRegistraveis(widget.timeline);
    final titulo = !temRegistros
        ? 'Nenhuma etapa registrada'
        : _auditoria.cadeiaIntegra
            ? 'Registros íntegros'
            : 'Divergência nos registros';
    final tema = Theme.of(context);
    final (icone, cor, fundo) = !temRegistros
        ? (
            Icons.pending_outlined,
            DeepSeaColors.secondary,
            DeepSeaColors.accent
          )
        : _auditoria.cadeiaIntegra
            ? (
                Icons.verified_user_rounded,
                DeepSeaColors.success,
                DeepSeaColors.successSurface
              )
            : (
                Icons.gpp_bad_rounded,
                DeepSeaColors.error,
                DeepSeaColors.errorSurface
              );
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        RoutePanel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: fundo,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(icone, color: cor, size: 21),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      titulo,
                      style: tema.textTheme.titleLarge
                          ?.copyWith(color: DeepSeaColors.accent),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              const Text(
                'A auditoria verifica os códigos SHA-256 e o vínculo entre as etapas registradas.',
                style: TextStyle(color: DeepSeaColors.secondaryContainer),
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  _MiniMetric(
                    label: 'Etapas registradas',
                    value: '${_auditoria.totalMarcos} de $totalEtapas',
                  ),
                  const SizedBox(width: 8),
                  _MiniMetric(
                    label: 'Arquivos vinculados',
                    value: '${_auditoria.totalEvidencias}',
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: _revalidando ? null : _revalidar,
          icon: const Icon(Icons.refresh_rounded),
          label: Text(_revalidando ? 'Verificando…' : 'Verificar registros'),
        ),
        const SizedBox(height: 14),
        if (temRegistros)
          const Text(
            'Verificação por etapa',
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w800,
              color: DeepSeaColors.primary,
            ),
          ),
        const SizedBox(height: 8),
        ..._auditoria.blocos.map(
          (b) => Card(
            margin: const EdgeInsets.only(bottom: 10),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(
                          '${b.sequencia}. ${rotuloEtapa(b.etapa)}',
                          style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 14,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        b.encadeamentoValido ? 'Confere' : 'Divergência',
                        style: TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          color: b.encadeamentoValido
                              ? DeepSeaColors.success
                              : DeepSeaColors.error,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: DeepSeaColors.primary,
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Código registrado\n${b.hashArmazenado}',
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            fontSize: 10,
                            color: Colors.white,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Código anterior\n${b.sequencia == 1 ? 'Início do histórico' : b.hashAnterior}',
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            fontSize: 10,
                            color: DeepSeaColors.secondaryContainer,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    b.responsavel,
                    style: const TextStyle(
                      fontSize: 11,
                      color: DeepSeaColors.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        if (temRegistros)
          ExpansionTile(
            title: const Text('Resumo do histórico (raiz de Merkle)'),
            childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            children: [SelectableText(_auditoria.merkleRoot)],
          ),
        const SizedBox(height: 8),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                const Text(
                  'Código para consulta pública',
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Escaneie o QR para obter o código da etiqueta e use-o na página de rastreio do MovSeg.',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 12,
                    color: DeepSeaColors.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 12),
                QrImageView(
                  data: _auditoria.codigoQr,
                  version: QrVersions.auto,
                  size: 140,
                ),
                const SizedBox(height: 6),
                Text(
                  _auditoria.codigoQr,
                  style: const TextStyle(
                    fontFamily: 'monospace',
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _MiniMetric extends StatelessWidget {
  final String label;
  final String value;

  const _MiniMetric({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: const Color(0x17FFFFFF),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          children: [
            Text(
              value,
              style: const TextStyle(
                fontWeight: FontWeight.w800,
                fontSize: 18,
                color: DeepSeaColors.accent,
              ),
            ),
            Text(
              label,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 11,
                color: DeepSeaColors.secondaryContainer,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
