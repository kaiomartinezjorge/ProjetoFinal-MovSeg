import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/movseg_models.dart';

class MovSegApiClient {
  MovSegApiClient({http.Client Function()? criarCliente})
      : _criarCliente = criarCliente ?? http.Client.new;

  final http.Client Function() _criarCliente;
  static String get baseUrl {
    const envUrl = String.fromEnvironment('API_URL');
    if (envUrl.isNotEmpty) {
      final uri = Uri.tryParse(envUrl);
      if (uri == null ||
          uri.host.isEmpty ||
          uri.userInfo.isNotEmpty ||
          uri.hasQuery ||
          uri.hasFragment ||
          (uri.path.isNotEmpty && uri.path != '/') ||
          !(['https', if (!kReleaseMode) 'http'].contains(uri.scheme))) {
        throw Exception('Configure uma URL HTTPS válida para a API do MovSeg.');
      }
      return uri.origin;
    }
    if (kReleaseMode) {
      throw Exception('Configure API_URL para executar esta versão do MovSeg.');
    }
    if (kIsWeb) return 'http://localhost:8080';
    return defaultTargetPlatform == TargetPlatform.android
        ? 'http://10.0.2.2:8080'
        : 'http://localhost:8080';
  }

  static const _tokenKey = 'movseg_mobile_token';
  static const _userKey = 'movseg_mobile_user';
  static const _sessionKey = 'movseg_mobile_session';
  static const secureStorage = FlutterSecureStorage(
    aOptions: AndroidOptions(
      migrateOnAlgorithmChange: true,
      migrateWithBackup: true,
      resetOnError: false,
    ),
    iOptions:
        IOSOptions(accessibility: KeychainAccessibility.unlocked_this_device),
  );

  String? _token;
  String? _refresh;
  Usuario? _usuario;
  Future<bool>? _renovacao;
  Future<void>? _saida;
  int _geracao = 0;
  VoidCallback? onSessaoExpirada;

  Usuario? get usuario => _usuario;
  bool get isAuthenticated => _token != null && _usuario != null;

  Future<void> registrarFalha({required bool interface}) async {
    if (!const bool.fromEnvironment('MOVSEG_METRICAS') || !isAuthenticated) {
      return;
    }
    try {
      await _comPrazo(
          (cliente) => cliente.post(
                Uri.parse('$baseUrl/api/v1/dashboard/metricas'),
                headers: {..._authHeaders, 'Content-Type': 'application/json'},
                body: jsonEncode({
                  'evento': interface ? 'ERRO_FLUTTER' : 'ERRO_DART',
                  'valor': 1,
                }),
              ),
          prazo: const Duration(seconds: 3));
    } catch (_) {
      // Uma falha de diagnóstico não deve disparar nova captura global.
    }
  }

  Future<void> carregarSessao() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_tokenKey);
      await prefs.remove(_userKey);
      if (kIsWeb) return;
      final raw = await secureStorage.read(key: _sessionKey);
      if (raw == null) return;
      final data = jsonDecode(raw);
      if (data is! Map || data['refreshToken'] is! String) {
        throw const FormatException();
      }
      _refresh = data['refreshToken'] as String;
      await _renovarSessao();
    } catch (_) {
      // Uma falha de rede não autoriza a abertura de dados locais.
      _refresh = null;
      _token = null;
      _usuario = null;
    }
  }

  Future<void> sair() =>
      _saida ??= _encerrar().whenComplete(() => _saida = null);

  Future<void> _encerrar() async {
    final pendente = _renovacao;
    if (pendente != null) await pendente;
    final refresh = _refresh;
    if (refresh != null) {
      final resposta = await _postAuth('logout', {'refreshToken': refresh});
      if (resposta.statusCode != 401 && resposta.statusCode >= 400) {
        throw _erro(resposta);
      }
    }
    await _limparSessao();
  }

  Future<void> _limparSessao() async {
    _geracao++;
    _token = null;
    _refresh = null;
    _usuario = null;
    if (!kIsWeb) await secureStorage.delete(key: _sessionKey);
  }

  Future<Usuario> login(String login, String senha) async {
    await _saida;
    final res = await _postAuth('login', {'login': login, 'senha': senha});
    if (res.statusCode >= 400) throw _erro(res);
    final user = await _salvarSessao(res);
    _geracao++;
    return user;
  }

  Future<Usuario> _salvarSessao(http.Response resposta) async {
    final data =
        jsonDecode(utf8.decode(resposta.bodyBytes)) as Map<String, dynamic>;
    final user = Usuario.fromJson(data['usuario'] as Map<String, dynamic>);
    final refresh = data['refreshToken'] as String;
    final token = data['token'] as String;
    if (refresh.isEmpty || token.isEmpty) throw const FormatException();
    if (!kIsWeb) {
      await secureStorage.write(
        key: _sessionKey,
        value: jsonEncode({'refreshToken': refresh}),
      );
    }
    _token = token;
    _refresh = refresh;
    _usuario = user;
    return user;
  }

  Future<http.Response> _postAuth(String acao, Map<String, String> dados) =>
      _comPrazo((cliente) => cliente.post(
            Uri.parse('$baseUrl/api/v1/auth/$acao'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode(dados),
          ));

  Future<bool> _renovarSessao() {
    if (_saida != null) return Future.value(false);
    return _renovacao ??= _pedirRenovacao().whenComplete(() {
      _renovacao = null;
    });
  }

  Future<bool> _pedirRenovacao() async {
    final refresh = _refresh;
    if (refresh == null) return false;
    final resposta = await _postAuth('refresh', {'refreshToken': refresh});
    if (resposta.statusCode == 401) {
      await _expirar();
      return false;
    }
    if (resposta.statusCode >= 400) throw _erro(resposta);
    await _salvarSessao(resposta);
    return true;
  }

  Future<void> _expirar() async {
    try {
      await _limparSessao();
    } finally {
      onSessaoExpirada?.call();
    }
  }

  Future<http.Response> _comPrazo(
    Future<http.Response> Function(http.Client) enviar, {
    Duration prazo = const Duration(seconds: 20),
  }) async {
    final cliente = _criarCliente();
    try {
      return await enviar(cliente).timeout(prazo);
    } on TimeoutException {
      throw const MovSegApiError(
          'A solicitação demorou demais. Tente novamente.', 0);
    } on http.ClientException {
      throw const MovSegApiError(
          'Sem conexão com o MovSeg. Tente novamente.', 0);
    } finally {
      cliente.close();
    }
  }

  Future<http.Response> _autenticado(
    Future<http.Response> Function(http.Client) enviar, {
    Duration prazo = const Duration(seconds: 20),
  }) async {
    final geracao = _geracao;
    void verificarSessao() {
      if (_geracao != geracao || _saida != null || !isAuthenticated) {
        throw const MovSegApiError('Sessão expirada. Entre novamente.', 401);
      }
    }

    if (_token == null && !await _renovarSessao()) {
      throw const MovSegApiError('Sessão expirada. Entre novamente.', 401);
    }
    verificarSessao();
    final tokenEnviado = _token;
    var resposta = await _comPrazo(enviar, prazo: prazo);
    verificarSessao();
    if (resposta.statusCode == 401 &&
        ((_token != null && _token != tokenEnviado) ||
            await _renovarSessao())) {
      verificarSessao();
      resposta = await _comPrazo(enviar, prazo: prazo);
      verificarSessao();
      if (resposta.statusCode == 401) await _expirar();
    }
    if (resposta.statusCode >= 400) throw _erro(resposta);
    return resposta;
  }

  Future<Map<String, String>> prepararMidia() async {
    // A reprodução pode abrir múltiplos intervalos autenticados.
    if (!await _renovarSessao()) {
      throw const MovSegApiError('Sessão expirada. Entre novamente.', 401);
    }
    return _authHeaders;
  }

  Map<String, String> get _authHeaders => {
        if (_token != null) 'Authorization': 'Bearer $_token',
      };

  Map<String, String> get headersEvidencia => _authHeaders;

  static const tamanhoPagina = 30;

  Future<List<UnidadeResumo>> listarUnidades(
      {String? busca, int pagina = 0}) async {
    final uri = Uri.parse('$baseUrl/api/v1/unidades').replace(
      queryParameters: {
        'pagina': '$pagina',
        'tamanho': '$tamanhoPagina',
        if (busca != null && busca.isNotEmpty) 'busca': busca,
      },
    );
    final res = await _autenticado(
        (cliente) => cliente.get(uri, headers: _authHeaders));
    final list = jsonDecode(utf8.decode(res.bodyBytes)) as List;
    return list
        .map((e) => UnidadeResumo.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<TimelineUnidade> buscarTimelinePorCodigo(String codigo) async {
    final res = await _autenticado((cliente) => cliente.get(
          Uri.parse(
              '$baseUrl/api/v1/unidades/codigo/${Uri.encodeComponent(codigo)}'),
          headers: _authHeaders,
        ));
    return TimelineUnidade.fromJson(
      jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>,
    );
  }

  Future<TimelineUnidade> buscarTimeline(String unidadeId) async {
    final res = await _autenticado((cliente) => cliente.get(
          Uri.parse('$baseUrl/api/v1/unidades/$unidadeId/timeline'),
          headers: _authHeaders,
        ));
    return TimelineUnidade.fromJson(
      jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>,
    );
  }

  Future<AuditoriaLedger> revalidarLedger(String unidadeId) async {
    final res = await _autenticado((cliente) => cliente.post(
          Uri.parse('$baseUrl/api/v1/unidades/$unidadeId/revalidar-ledger'),
          headers: _authHeaders,
        ));
    return AuditoriaLedger.fromJson(
      jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>,
    );
  }

  Future<MarcoRastreabilidade> registrarMarcoComEvidencias({
    required String unidadeId,
    required String etapa,
    required String resultado,
    required String localDescricao,
    required String observacoes,
    required Map<String, dynamic> checklistMetadados,
    required double? latitude,
    required double? longitude,
    required bool houveAvaria,
    String? tipoAvaria,
    String? descricaoAvaria,
    required List<EvidenciaLocalPayload> evidencias,
    String? operacaoId,
  }) async {
    final uri = Uri.parse(
      '$baseUrl/api/v1/unidades/$unidadeId/marcos-com-evidencias',
    );
    final dados = jsonEncode({
      'etapa': etapa,
      'resultado': resultado,
      'localDescricao': localDescricao,
      'observacoes': observacoes,
      'checklistMetadados': checklistMetadados,
      'latitude': latitude,
      'longitude': longitude,
      'houveAvaria': houveAvaria,
      'tipoAvaria': tipoAvaria,
      'descricaoAvaria': descricaoAvaria,
    });

    final res = await _autenticado((cliente) async {
      final req = http.MultipartRequest('POST', uri);
      req.headers.addAll(_authHeaders);
      if (operacaoId != null) req.headers['Idempotency-Key'] = operacaoId;
      req.files.add(http.MultipartFile.fromString(
        'dados',
        dados,
        contentType: MediaType('application', 'json'),
      ));

      for (final ev in evidencias) {
        final parts = ev.mimeType.split('/');
        req.files.add(http.MultipartFile(
          'arquivos',
          ev.abrir(),
          ev.tamanho,
          filename: ev.filename,
          contentType:
              MediaType(parts[0], parts.length > 1 ? parts[1] : 'octet-stream'),
        ));
        req.files.add(http.MultipartFile.fromString('tipos', ev.tipoEvidencia));
        req.files.add(http.MultipartFile.fromString('legendas', ev.legenda));
      }
      return http.Response.fromStream(await cliente.send(req));
    }, prazo: const Duration(minutes: 5));
    return MarcoRastreabilidade.fromJson(
      jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>,
    );
  }

  MovSegApiError _erro(http.Response resposta) => MovSegApiError(
        _extrairErro(utf8.decode(resposta.bodyBytes), resposta.statusCode),
        resposta.statusCode,
      );

  String _extrairErro(String body, int status) {
    try {
      final decoded = jsonDecode(body) as Map<String, dynamic>;
      if (decoded['erro'] != null) return decoded['erro'].toString();
    } catch (_) {}
    return 'Erro HTTP $status';
  }
}

class EvidenciaLocalPayload {
  final int tamanho;
  final Stream<List<int>> Function() abrir;
  final Uint8List? miniatura;
  final String? idLocal;
  final String filename;
  final String mimeType;
  final String tipoEvidencia;
  final String legenda;
  final String sha256;

  EvidenciaLocalPayload({
    required this.tamanho,
    required this.abrir,
    this.miniatura,
    this.idLocal,
    required this.filename,
    required this.mimeType,
    required this.tipoEvidencia,
    required this.legenda,
    required this.sha256,
  });

  bool get isVideo => mimeType.startsWith('video/');
}

class MovSegApiError implements Exception {
  const MovSegApiError(this.mensagem, this.status);

  final String mensagem;
  final int status;

  @override
  String toString() => mensagem;
}
