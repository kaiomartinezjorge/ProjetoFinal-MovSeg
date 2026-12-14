import 'dart:async';
import 'dart:convert';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:image_picker/image_picker.dart';
import 'package:uuid/uuid.dart';

import '../models/etapas.dart';
import '../models/movseg_models.dart';
import '../services/api_client.dart';
import '../services/arquivos_rascunho.dart';
import '../theme/deepsea_theme.dart';
import '../widgets/route_panel.dart';

class NovoRegistroScreen extends StatefulWidget {
  final MovSegApiClient api;
  final TimelineUnidade timeline;
  final VoidCallback onRegistrado;

  const NovoRegistroScreen({
    super.key,
    required this.api,
    required this.timeline,
    required this.onRegistrado,
  });

  @override
  State<NovoRegistroScreen> createState() => _NovoRegistroScreenState();
}

class _NovoRegistroScreenState extends State<NovoRegistroScreen> {
  static const _capacidade = 100 * 1024 * 1024;
  static const _limiteArquivos = 10;

  final _picker = ImagePicker();
  final _localCtrl = TextEditingController();
  final _obsCtrl = TextEditingController();
  final _tipoAvariaCtrl = TextEditingController();
  final _evidencias = <EvidenciaLocalPayload>[];
  final _checklist = <String, bool>{};

  bool? _houveAvaria;
  ({double latitude, double longitude, double accuracy})? _posicao;
  String? _erroGps;
  String? _erro;
  bool _localizando = false;
  bool _capturando = false;
  bool _enviando = false;
  bool _restaurando = false;
  bool _falhaRestauracao = false;
  bool _confirmado = false;
  bool _pendente = false;
  String? _operacao;
  Timer? _salvamento;
  Future<void> _gravacao = Future.value();

  EtapaColeta? get _etapa => proximaEtapa(widget.timeline);

  bool get _ocupado =>
      _enviando ||
      _capturando ||
      _localizando ||
      _restaurando ||
      _falhaRestauracao ||
      _confirmado;
  bool get _edicaoBloqueada => _ocupado || _pendente;
  late final String? _dono;
  String? get _chaveRascunho => _etapa == null || _dono == null
      ? null
      : 'coleta_${_dono}_${widget.timeline.unidade.id}_${_etapa!.codigo}';

  @override
  void initState() {
    super.initState();
    _dono = widget.api.usuario?.id;
    _restaurar();
  }

  bool _mesmoRegistro(String id, EtapaColeta? etapa) =>
      widget.timeline.unidade.id == id && _etapa == etapa;

  @override
  void dispose() {
    _salvamento?.cancel();
    if (!_restaurando && !_enviando) unawaited(_salvarSilenciosamente());
    _localCtrl.dispose();
    _obsCtrl.dispose();
    _tipoAvariaCtrl.dispose();
    super.dispose();
  }

  @override
  void didUpdateWidget(covariant NovoRegistroScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.timeline.unidade.id != widget.timeline.unidade.id ||
        proximaEtapa(oldWidget.timeline) != _etapa) {
      _salvamento?.cancel();
      _localCtrl.clear();
      _obsCtrl.clear();
      _tipoAvariaCtrl.clear();
      _evidencias.clear();
      _checklist.clear();
      _houveAvaria = null;
      _posicao = null;
      _erroGps = null;
      _erro = null;
      _operacao = null;
      _pendente = false;
      _falhaRestauracao = false;
      _confirmado = false;
      _restaurar();
    }
  }

  Future<void> _capturarGps() async {
    if (_edicaoBloqueada) return;
    final unidadeId = widget.timeline.unidade.id;
    final etapa = _etapa;
    setState(() {
      _localizando = true;
      _erroGps = null;
    });
    try {
      if (!await Geolocator.isLocationServiceEnabled()) {
        throw const _FalhaColeta(
            'Ative a localização no dispositivo e tente novamente.');
      }
      var permissao = await Geolocator.checkPermission();
      if (permissao == LocationPermission.denied) {
        permissao = await Geolocator.requestPermission();
      }
      if (permissao == LocationPermission.denied ||
          permissao == LocationPermission.deniedForever) {
        throw const _FalhaColeta(
            'Permita o acesso à localização nas configurações do dispositivo.');
      }
      final posicao = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 10),
        ),
      );
      if (mounted && _mesmoRegistro(unidadeId, etapa)) {
        setState(() => _posicao = (
              latitude: posicao.latitude,
              longitude: posicao.longitude,
              accuracy: posicao.accuracy,
            ));
        _agendarSalvamento();
      }
    } on _FalhaColeta catch (erro) {
      if (mounted && _mesmoRegistro(unidadeId, etapa)) {
        setState(() => _erroGps = erro.mensagem);
      }
    } catch (_) {
      if (mounted && _mesmoRegistro(unidadeId, etapa)) {
        setState(() => _erroGps =
            'Localização indisponível. Tente novamente ou descreva o local.');
      }
    } finally {
      if (mounted) setState(() => _localizando = false);
    }
  }

  Future<void> _capturarMidia(ImageSource source, {required bool video}) async {
    if (_edicaoBloqueada || _evidencias.length >= _limiteArquivos) return;
    final unidadeId = widget.timeline.unidade.id;
    final etapa = _etapa;
    final chave = _chaveRascunho;
    setState(() {
      _capturando = true;
      _erro = null;
    });
    try {
      if (!kIsWeb &&
          defaultTargetPlatform == TargetPlatform.android &&
          chave != null) {
        await _salvar();
        await MovSegApiClient.secureStorage
            .write(key: 'captura_movseg', value: chave);
      }
      final arquivo = video
          ? await _picker.pickVideo(
              source: source, maxDuration: const Duration(seconds: 45))
          : await _picker.pickImage(
              source: source,
              imageQuality: 85,
              maxWidth: 3000,
              maxHeight: 3000);
      if (arquivo == null || !mounted || !_mesmoRegistro(unidadeId, etapa)) {
        return;
      }
      await _guardarMidia(arquivo, video: video, chave: chave);
    } on _FalhaColeta catch (erro) {
      if (mounted && _mesmoRegistro(unidadeId, etapa)) {
        _mostrarErro(erro.mensagem);
      }
    } catch (_) {
      if (mounted && _mesmoRegistro(unidadeId, etapa)) {
        _mostrarErro(
            'Não foi possível abrir a mídia. Verifique as permissões e tente novamente.');
      }
    } finally {
      if (!kIsWeb &&
          defaultTargetPlatform == TargetPlatform.android &&
          chave != null) {
        await MovSegApiClient.secureStorage
            .delete(key: 'captura_movseg')
            .catchError((_) {});
      }
      if (mounted) setState(() => _capturando = false);
    }
  }

  Future<void> _guardarMidia(XFile arquivo,
      {required bool video, required String? chave}) async {
    final totalAtual = _evidencias.fold<int>(
        0, (total, evidencia) => total + evidencia.tamanho);
    final tamanho = await arquivo.length();
    if (_evidencias.length >= _limiteArquivos ||
        tamanho == 0 ||
        tamanho > _capacidade - totalAtual) {
      throw const _FalhaColeta(
          'Escolha até 10 arquivos válidos, com até 100 MB no total.');
    }
    final mimeType = _mimeType(arquivo);
    if (mimeType == null || !mimeType.startsWith(video ? 'video/' : 'image/')) {
      throw const _FalhaColeta(
          'Use uma foto JPG, PNG ou um vídeo MP4 compatível.');
    }
    final id = const Uuid().v4();
    final hash = await sha256.bind(arquivo.openRead()).first;
    final miniatura = !video && tamanho <= 2 * 1024 * 1024
        ? await arquivo.readAsBytes()
        : null;
    final fluxo = await guardarArquivo(id, arquivo, tamanho);
    if (!mounted || _chaveRascunho != chave) {
      await apagarArquivo(id);
      return;
    }
    setState(() => _evidencias.add(EvidenciaLocalPayload(
          tamanho: tamanho,
          abrir: fluxo,
          miniatura: miniatura,
          idLocal: id,
          filename: arquivo.name,
          mimeType: mimeType,
          tipoEvidencia: '',
          legenda: '',
          sha256: hash.toString(),
        )));
    await _salvar();
  }

  Future<void> _restaurar() async {
    final chave = _chaveRascunho;
    if (kIsWeb || chave == null) return;
    _restaurando = true;
    try {
      final raw = await MovSegApiClient.secureStorage.read(key: chave);
      if (!mounted || _chaveRascunho != chave) return;
      if (raw != null) {
        final dados = jsonDecode(raw) as Map<String, dynamic>;
        _localCtrl.text = dados['local'] as String;
        _obsCtrl.text = dados['observacoes'] as String;
        _tipoAvariaCtrl.text = dados['tipo'] as String;
        _houveAvaria = dados['avaria'] as bool?;
        _pendente = dados['pendente'] == true;
        _operacao = dados['operacao'] as String?;
        _checklist.addAll(Map<String, bool>.from(dados['checklist'] as Map));
        final lat = (dados['lat'] as num?)?.toDouble();
        final lon = (dados['lon'] as num?)?.toDouble();
        if (lat != null && lon != null) {
          _posicao = (
            latitude: lat,
            longitude: lon,
            accuracy: (dados['accuracy'] as num).toDouble()
          );
        }
        for (final midia in dados['midias'] as List) {
          final id = midia['id'] as String;
          final tamanho = midia['tamanho'] as int;
          _evidencias.add(EvidenciaLocalPayload(
            tamanho: tamanho,
            idLocal: id,
            abrir: () => lerArquivo(id, tamanho),
            filename: midia['nome'] as String,
            mimeType: midia['mime'] as String,
            tipoEvidencia: '',
            legenda: '',
            sha256: midia['hash'] as String,
          ));
        }
      }
      if (defaultTargetPlatform == TargetPlatform.android &&
          await MovSegApiClient.secureStorage.read(key: 'captura_movseg') ==
              chave) {
        final captura = await _picker.retrieveLostData();
        for (final arquivo in captura.files ?? <XFile>[]) {
          await _guardarMidia(arquivo,
              video: _mimeType(arquivo)?.startsWith('video/') == true,
              chave: chave);
        }
        await MovSegApiClient.secureStorage.delete(key: 'captura_movseg');
      }
    } catch (_) {
      if (mounted && _chaveRascunho == chave) {
        _falhaRestauracao = true;
        _erro =
            'Não foi possível recuperar a coleta. Reabra o móvel para tentar novamente. O rascunho foi preservado.';
      }
    } finally {
      if (mounted && _chaveRascunho == chave) {
        setState(() => _restaurando = false);
      }
    }
  }

  void _agendarSalvamento() {
    _salvamento?.cancel();
    _salvamento =
        Timer(const Duration(milliseconds: 350), _salvarSilenciosamente);
  }

  Future<void> _salvarSilenciosamente() async {
    try {
      await _salvar();
    } catch (_) {
      if (mounted) {
        setState(() => _erro = 'Falha ao guardar a coleta neste aparelho.');
      }
    }
  }

  Future<void> _salvar() {
    final chave = _chaveRascunho;
    if (kIsWeb || chave == null || _falhaRestauracao || _confirmado) {
      return Future.value();
    }
    final dados = jsonEncode({
      'local': _localCtrl.text,
      'observacoes': _obsCtrl.text,
      'tipo': _tipoAvariaCtrl.text,
      'avaria': _houveAvaria,
      'checklist': _checklist,
      'lat': _posicao?.latitude,
      'lon': _posicao?.longitude,
      'accuracy': _posicao?.accuracy,
      'pendente': _pendente,
      'operacao': _operacao,
      'midias': _evidencias
          .map((ev) => {
                'id': ev.idLocal,
                'tamanho': ev.tamanho,
                'nome': ev.filename,
                'mime': ev.mimeType,
                'hash': ev.sha256,
              })
          .toList(),
    });
    return _gravacao =
        _gravacao.then<void>((_) {}, onError: (Object _) {}).then(
              (_) =>
                  MovSegApiClient.secureStorage.write(key: chave, value: dados),
            );
  }

  String? _mimeType(XFile arquivo) {
    const formatos = {
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'webp': 'image/webp',
      'avif': 'image/avif',
      'heic': 'image/heic',
      'heif': 'image/heif',
      'bmp': 'image/bmp',
      'mp4': 'video/mp4',
      'webm': 'video/webm',
      'mov': 'video/quicktime',
      'm4v': 'video/x-m4v',
      '3gp': 'video/3gpp',
      'ogv': 'video/ogg',
    };
    final mime = arquivo.mimeType?.toLowerCase().split(';').first.trim();
    if (formatos.containsValue(mime)) return mime;
    return formatos[arquivo.name.toLowerCase().split('.').last];
  }

  EvidenciaLocalPayload _classificar(
      EvidenciaLocalPayload evidencia, EtapaColeta etapa) {
    final comAvaria = _houveAvaria == true;
    final naEntrega =
        etapa == EtapaColeta.recebimento || etapa == EtapaColeta.posEntrega;
    final String tipo;
    if (evidencia.isVideo) {
      tipo = comAvaria
          ? 'VIDEO_AVARIA'
          : (naEntrega ? 'VIDEO_ENTREGA' : 'VIDEO_TRANSPORTE');
    } else {
      tipo = comAvaria
          ? 'FOTO_AVARIA'
          : switch (etapa) {
              EtapaColeta.fabricacao || EtapaColeta.inspecao => 'FOTO_PRODUTO',
              EtapaColeta.embalagem => 'FOTO_EMBALAGEM',
              EtapaColeta.expedicao || EtapaColeta.transporte => 'FOTO_CARGA',
              EtapaColeta.recebimento ||
              EtapaColeta.posEntrega =>
                'FOTO_ENTREGA',
            };
    }
    final midia = evidencia.isVideo ? 'Vídeo' : 'Foto';
    return EvidenciaLocalPayload(
      tamanho: evidencia.tamanho,
      abrir: evidencia.abrir,
      filename: evidencia.filename,
      mimeType: evidencia.mimeType,
      tipoEvidencia: tipo,
      legenda:
          '$midia ${comAvaria ? 'de avaria' : 'da vistoria'} – ${etapa.titulo}',
      sha256: evidencia.sha256,
    );
  }

  void _mostrarErro(String mensagem) {
    setState(() => _erro = mensagem);
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(mensagem)));
  }

  Future<void> _removerMidia(int indice) async {
    final evidencia = _evidencias[indice];
    setState(() => _evidencias.removeAt(indice));
    try {
      await _salvar();
      if (evidencia.idLocal case final id?) await apagarArquivo(id);
    } catch (_) {
      if (mounted) _mostrarErro('Não foi possível atualizar o rascunho.');
    }
  }

  void _atualizarFormulario(VoidCallback atualizar) {
    setState(atualizar);
    _agendarSalvamento();
  }

  Future<void> _enviarMarco(EtapaColeta etapa) async {
    if (_ocupado || !etapa.permite(widget.api.usuario?.perfil)) return;
    if (_evidencias.isEmpty) {
      _mostrarErro('Adicione pelo menos uma foto ou vídeo.');
      return;
    }
    final houveAvaria = _houveAvaria;
    final unidadeId = widget.timeline.unidade.id;
    final chave = _chaveRascunho;
    if (houveAvaria == null) {
      _mostrarErro('Informe a condição do móvel antes de enviar.');
      return;
    }
    final tipoAvaria = _tipoAvariaCtrl.text.trim();
    final observacao = _obsCtrl.text.trim();
    if (houveAvaria && (tipoAvaria.isEmpty || observacao.isEmpty)) {
      _mostrarErro('Informe o tipo de avaria e descreva o que foi encontrado.');
      return;
    }

    setState(() {
      _enviando = true;
      _pendente = true;
      _erro = null;
    });
    _operacao ??= const Uuid().v4();
    var salvo = false;
    try {
      _salvamento?.cancel();
      await _salvar();
      salvo = !kIsWeb && chave != null;
      if (!mounted ||
          !_mesmoRegistro(unidadeId, etapa) ||
          widget.api.usuario?.id != _dono) {
        return;
      }
      final arquivos =
          _evidencias.map((e) => e.idLocal).whereType<String>().toList();
      await widget.api.registrarMarcoComEvidencias(
        unidadeId: unidadeId,
        etapa: etapa.codigo,
        resultado: houveAvaria
            ? 'REPROVADO'
            : (_checklist.containsValue(false)
                ? 'APROVADO_COM_RESSALVA'
                : 'APROVADO'),
        localDescricao: _localCtrl.text.trim(),
        observacoes: observacao,
        checklistMetadados: {..._checklist, 'houve_avaria': houveAvaria},
        latitude: _posicao?.latitude,
        longitude: _posicao?.longitude,
        houveAvaria: houveAvaria,
        tipoAvaria: houveAvaria ? tipoAvaria : null,
        descricaoAvaria: houveAvaria ? observacao : null,
        evidencias: _evidencias
            .map((evidencia) => _classificar(evidencia, etapa))
            .toList(),
        operacaoId: _operacao,
      );
      if (mounted && _mesmoRegistro(unidadeId, etapa)) {
        setState(() {
          _confirmado = true;
          _pendente = false;
          _operacao = null;
          _evidencias.clear();
        });
      }
      var falhaLimpeza = false;
      if (!kIsWeb && chave != null) {
        for (final id in arquivos) {
          try {
            await apagarArquivo(id);
          } catch (_) {
            falhaLimpeza = true;
          }
        }
        try {
          await MovSegApiClient.secureStorage.delete(key: chave);
        } catch (_) {
          falhaLimpeza = true;
        }
      }
      if (mounted && _mesmoRegistro(unidadeId, etapa)) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
              content: Text(falhaLimpeza
                  ? 'Etapa registrada. A limpeza local ficou incompleta.'
                  : '${etapa.titulo} registrada com sucesso.')),
        );
        widget.onRegistrado();
      }
    } catch (erro) {
      if (mounted && _mesmoRegistro(unidadeId, etapa)) {
        if (!salvo ||
            (erro is MovSegApiError &&
                [400, 403, 404, 409, 413, 415, 422].contains(erro.status))) {
          _pendente = false;
          _operacao = null;
          await _salvarSilenciosamente();
        }
        if (!mounted) return;
        if (!salvo && !kIsWeb) {
          _mostrarErro(
              'Falha ao guardar a coleta. Verifique o espaço e tente novamente.');
          return;
        }
        _mostrarErro(_pendente && !kIsWeb
            ? 'Envio pendente. A coleta está guardada no aparelho. ${erro.toString()}'
            : erro.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  Map<String, String> _itens(EtapaColeta etapa) {
    return switch (etapa) {
      EtapaColeta.fabricacao => {
          'pecas_conferidas': 'Peças e componentes conferidos',
          'acabamento_integro': 'Acabamento sem danos aparentes',
        },
      EtapaColeta.inspecao => {
          'acabamento_integro': 'Acabamento sem danos aparentes',
          for (final item in widget.timeline.unidade.produto.checklistPadrao)
            if (item.codigo.isNotEmpty && item.item.isNotEmpty)
              'produto_${item.codigo}': item.item,
        },
      EtapaColeta.embalagem => {
          'protecao_quinas': 'Proteções e cantoneiras aplicadas',
          'lacre_integro': 'Embalagem e lacre íntegros',
        },
      EtapaColeta.expedicao => {
          'volumes_conferidos': 'Volumes e etiquetas conferidos',
          'carga_fixada': 'Carga protegida e fixada',
        },
      EtapaColeta.transporte => {
          'carga_fixada': 'Carga protegida e fixada',
          'lacre_integro': 'Embalagem e lacre íntegros',
        },
      EtapaColeta.recebimento => {
          'volumes_conferidos': 'Volumes conferidos na chegada',
          'lacre_integro': 'Embalagem e lacre íntegros',
        },
      EtapaColeta.posEntrega => {
          'volumes_entregues': 'Volumes entregues no destino',
          'condicao_movel_conferida':
              'Condição do móvel conferida após a descarga',
        },
    };
  }

  String _orientacao(EtapaColeta etapa) => switch (etapa) {
        EtapaColeta.fabricacao =>
          'Fotografe as peças e o acabamento ao concluir a produção.',
        EtapaColeta.inspecao =>
          'Fotografe o móvel e os pontos verificados na inspeção.',
        EtapaColeta.embalagem =>
          'Fotografe os volumes, as proteções e o lacre.',
        EtapaColeta.expedicao =>
          'Fotografe a carga e a embalagem antes da saída da fábrica.',
        EtapaColeta.transporte =>
          'Fotografe a condição da carga durante a vistoria antes da entrega.',
        EtapaColeta.recebimento =>
          'Fotografe os volumes na chegada ao cliente, antes da descarga.',
        EtapaColeta.posEntrega =>
          'Fotografe o móvel após a descarga, incluindo eventuais avarias.',
      };

  String _responsavel(EtapaColeta etapa) => switch (etapa) {
        EtapaColeta.fabricacao ||
        EtapaColeta.embalagem =>
          'a equipe da fábrica',
        EtapaColeta.inspecao => 'a equipe de inspeção',
        EtapaColeta.expedicao => 'a equipe da fábrica ou o entregador',
        EtapaColeta.transporte ||
        EtapaColeta.recebimento ||
        EtapaColeta.posEntrega =>
          'o entregador',
      };

  @override
  Widget build(BuildContext context) {
    final etapa = _etapa;
    final tema = Theme.of(context);
    final cabecalho = RoutePanel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (etapa != null) ...[
            Text('Próxima etapa',
                style: tema.textTheme.labelLarge
                    ?.copyWith(color: DeepSeaColors.clay)),
            const SizedBox(height: 4),
          ],
          Text(
            etapa?.titulo ?? 'Coleta concluída',
            style: tema.textTheme.headlineSmall
                ?.copyWith(color: DeepSeaColors.accent),
          ),
          const SizedBox(height: 8),
          Text(
            etapa == null
                ? 'Todos os registros estão disponíveis no histórico.'
                : etapa.permite(widget.api.usuario?.perfil)
                    ? _orientacao(etapa)
                    : 'Esta etapa deve ser registrada por ${_responsavel(etapa)}.',
            style: tema.textTheme.bodyMedium
                ?.copyWith(color: DeepSeaColors.secondaryContainer),
          ),
        ],
      ),
    );
    if (etapa == null || !etapa.permite(widget.api.usuario?.perfil)) {
      return ListView(padding: const EdgeInsets.all(16), children: [cabecalho]);
    }
    if (_falhaRestauracao || _confirmado) {
      return ListView(padding: const EdgeInsets.all(16), children: [
        cabecalho,
        const SizedBox(height: 16),
        Semantics(
            liveRegion: true,
            child: Text(_confirmado
                ? 'Etapa registrada. Atualize o histórico para continuar.'
                : _erro!)),
      ]);
    }

    final podeCapturar =
        !_edicaoBloqueada && _evidencias.length < _limiteArquivos;
    final String? pendencia;
    if (_evidencias.isEmpty) {
      pendencia = 'Adicione uma foto ou um vídeo para enviar.';
    } else if (_houveAvaria == null) {
      pendencia = 'Informe a condição do móvel para enviar.';
    } else if (_houveAvaria == true &&
        (_tipoAvariaCtrl.text.trim().isEmpty || _obsCtrl.text.trim().isEmpty)) {
      pendencia = 'Preencha o tipo e a descrição da avaria.';
    } else {
      pendencia = null;
    }

    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 16),
            children: [
              cabecalho,
              const SizedBox(height: 10),
              _PainelRegistro(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.photo_library_outlined,
                            size: 19, color: DeepSeaColors.copper),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text('Evidências',
                              style: tema.textTheme.titleMedium),
                        ),
                        if (_evidencias.isNotEmpty)
                          Text('${_evidencias.length} de $_limiteArquivos',
                              style: tema.textTheme.bodySmall),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      children: [
                        FilledButton.icon(
                          onPressed: podeCapturar
                              ? () => _capturarMidia(ImageSource.camera,
                                  video: false)
                              : null,
                          icon: const Icon(Icons.photo_camera_outlined),
                          label: Text(_evidencias.isEmpty
                              ? 'Tirar foto'
                              : 'Tirar outra foto'),
                        ),
                        PopupMenuButton<(ImageSource, bool)>(
                          enabled: podeCapturar,
                          tooltip: 'Outras opções de captura',
                          onSelected: (opcao) =>
                              _capturarMidia(opcao.$1, video: opcao.$2),
                          itemBuilder: (_) => const [
                            PopupMenuItem(
                                value: (ImageSource.gallery, false),
                                child: Text('Escolher foto')),
                            PopupMenuItem(
                                value: (ImageSource.camera, true),
                                child: Text('Gravar vídeo')),
                            PopupMenuItem(
                                value: (ImageSource.gallery, true),
                                child: Text('Escolher vídeo')),
                          ],
                          child: const Padding(
                            padding: EdgeInsets.symmetric(
                                vertical: 11, horizontal: 6),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text('Mais opções'),
                                Icon(Icons.arrow_drop_down),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (_capturando) const LinearProgressIndicator(),
                    for (final (indice, evidencia) in _evidencias.indexed)
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        leading: SizedBox.square(
                          dimension: 42,
                          child: evidencia.miniatura == null
                              ? Icon(evidencia.isVideo
                                  ? Icons.videocam_outlined
                                  : Icons.image_outlined)
                              : ClipRRect(
                                  borderRadius: BorderRadius.circular(6),
                                  child: Image.memory(
                                    evidencia.miniatura!,
                                    fit: BoxFit.cover,
                                    cacheWidth: 128,
                                    errorBuilder: (_, __, ___) =>
                                        const Icon(Icons.image_outlined),
                                  ),
                                ),
                        ),
                        title: Text(evidencia.filename,
                            maxLines: 1, overflow: TextOverflow.ellipsis),
                        trailing: IconButton(
                          tooltip: 'Remover arquivo',
                          onPressed: _edicaoBloqueada
                              ? null
                              : () => _removerMidia(indice),
                          icon: const Icon(Icons.close),
                        ),
                      ),
                    if (_evidencias.length >= _limiteArquivos)
                      const Text('Limite de arquivos atingido.'),
                  ],
                ),
              ),
              const SizedBox(height: 10),
              _PainelRegistro(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Como está o móvel?',
                        style: tema.textTheme.titleMedium),
                    const SizedBox(height: 6),
                    _EscolhaBinaria(
                      valor: _houveAvaria,
                      positivo: 'Com avaria',
                      negativo: 'Sem avaria',
                      onChanged: _edicaoBloqueada
                          ? null
                          : (valor) =>
                              _atualizarFormulario(() => _houveAvaria = valor),
                    ),
                    if (_houveAvaria == true) ...[
                      const SizedBox(height: 10),
                      TextField(
                        controller: _tipoAvariaCtrl,
                        enabled: !_edicaoBloqueada,
                        maxLength: 80,
                        onChanged: (_) => _atualizarFormulario(() {}),
                        decoration: const InputDecoration(
                            labelText: 'Tipo de avaria',
                            hintText: 'Ex. quina amassada'),
                      ),
                      TextField(
                        controller: _obsCtrl,
                        enabled: !_edicaoBloqueada,
                        maxLength: 2000,
                        minLines: 2,
                        maxLines: 4,
                        onChanged: (_) => _atualizarFormulario(() {}),
                        decoration: const InputDecoration(
                            labelText: 'Descrição da avaria'),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 10),
              _detalhes(etapa),
            ],
          ),
        ),
        DecoratedBox(
          decoration: const BoxDecoration(
            color: Colors.white,
            border: Border(top: BorderSide(color: DeepSeaColors.border)),
          ),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (_erro != null)
                  Semantics(
                      liveRegion: true,
                      child: Text(_erro!,
                          style: TextStyle(color: tema.colorScheme.error)))
                else if (_pendente)
                  const Text(
                      'Envio pendente. A coleta está guardada neste aparelho.')
                else if (pendencia != null)
                  Text(pendencia, style: tema.textTheme.bodySmall),
                const SizedBox(height: 4),
                FilledButton.icon(
                  onPressed: _ocupado || pendencia != null
                      ? null
                      : () {
                          FocusScope.of(context).unfocus();
                          _enviarMarco(etapa);
                        },
                  icon: _enviando
                      ? const SizedBox.square(
                          dimension: 16,
                          child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.cloud_upload_outlined),
                  label: Text(_enviando
                      ? 'Enviando…'
                      : _pendente
                          ? 'Tentar envio novamente'
                          : 'Enviar registro'),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _detalhes(EtapaColeta etapa) {
    return Card(
      margin: EdgeInsets.zero,
      child: ExpansionTile(
        title: const Text('Detalhes da vistoria'),
        subtitle: const Text('Checklist, observações e local'),
        maintainState: true,
        childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        expandedCrossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final item in _itens(etapa).entries) ...[
            Text(item.value),
            _EscolhaBinaria(
              valor: _checklist[item.key],
              positivo: 'Conforme',
              negativo: 'Divergente',
              onChanged: _edicaoBloqueada
                  ? null
                  : (valor) =>
                      _atualizarFormulario(() => _checklist[item.key] = valor),
            ),
            const SizedBox(height: 8),
          ],
          if (_houveAvaria != true) ...[
            TextField(
              controller: _obsCtrl,
              enabled: !_edicaoBloqueada,
              maxLength: 2000,
              maxLines: 3,
              onChanged: (_) => _agendarSalvamento(),
              decoration: const InputDecoration(labelText: 'Observações'),
            ),
            const SizedBox(height: 10),
          ],
          TextField(
            controller: _localCtrl,
            enabled: !_edicaoBloqueada,
            maxLength: 200,
            onChanged: (_) => _agendarSalvamento(),
            decoration: const InputDecoration(labelText: 'Local da vistoria'),
          ),
          if (etapa.emCampo) ...[
            OutlinedButton.icon(
              onPressed: _edicaoBloqueada ? null : _capturarGps,
              icon: const Icon(Icons.my_location),
              label: Text(_localizando
                  ? 'Localizando…'
                  : _posicao == null
                      ? 'Usar minha localização'
                      : 'Atualizar localização'),
            ),
            if (_posicao != null)
              Text(
                  'Localização capturada (± ${_posicao!.accuracy.round()} m).'),
            if (_erroGps != null)
              Text(_erroGps!,
                  style: TextStyle(color: Theme.of(context).colorScheme.error)),
          ],
        ],
      ),
    );
  }
}

class _PainelRegistro extends StatelessWidget {
  final Widget child;
  const _PainelRegistro({required this.child});

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: EdgeInsets.zero,
      child: Padding(padding: const EdgeInsets.all(16), child: child),
    );
  }
}

class _EscolhaBinaria extends StatelessWidget {
  final bool? valor;
  final String positivo;
  final String negativo;
  final ValueChanged<bool>? onChanged;

  const _EscolhaBinaria({
    required this.valor,
    required this.positivo,
    required this.negativo,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 8,
      runSpacing: 4,
      children: [
        ChoiceChip(
          label: Text(negativo),
          selected: valor == false,
          onSelected: onChanged == null ? null : (_) => onChanged!(false),
        ),
        ChoiceChip(
          label: Text(positivo),
          selected: valor == true,
          onSelected: onChanged == null ? null : (_) => onChanged!(true),
        ),
      ],
    );
  }
}

class _FalhaColeta implements Exception {
  final String mensagem;
  const _FalhaColeta(this.mensagem);
}
