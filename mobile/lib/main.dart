import 'dart:async';
import 'dart:developer' as developer;

import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'services/publicacao.dart';
import 'screens/home_shell.dart';
import 'screens/login_screen.dart';
import 'services/api_client.dart';
import 'theme/deepsea_theme.dart';

void main() {
  if (kReleaseMode &&
      !configuracaoValida(
        const String.fromEnvironment('API_URL'),
        const String.fromEnvironment('PRIVACY_URL'),
        const String.fromEnvironment('PRIVACY_CONTACT'),
      )) {
    runApp(const MaterialApp(
      debugShowCheckedModeBanner: false,
      home: Scaffold(
        body: SafeArea(
            child: Center(
                child: Text(
          'Configuração incompleta. Solicite uma versão atualizada à equipe MovSeg.',
        ))),
      ),
    ));
    return;
  }
  final api = MovSegApiClient();
  FlutterError.onError = (details) {
    unawaited(api.registrarFalha(interface: true));
    developer.log('Falha de interface',
        name: 'movseg',
        level: 1000,
        error: details.exception.runtimeType,
        stackTrace: details.stack);
  };
  PlatformDispatcher.instance.onError = (error, stack) {
    unawaited(api.registrarFalha(interface: false));
    developer.log('Falha inesperada',
        name: 'movseg',
        level: 1000,
        error: error.runtimeType,
        stackTrace: stack);
    return true;
  };
  runApp(MovSegApp(api: api));
}

class MovSegApp extends StatefulWidget {
  const MovSegApp({super.key, this.api});
  final MovSegApiClient? api;

  @override
  State<MovSegApp> createState() => _MovSegAppState();
}

class _MovSegAppState extends State<MovSegApp> {
  late final MovSegApiClient _api = widget.api ?? MovSegApiClient();
  bool _ready = false;

  @override
  void initState() {
    super.initState();
    _api.onSessaoExpirada = () {
      if (mounted) setState(() {});
    };
    _init();
  }

  Future<void> _init() async {
    try {
      await _api.carregarSessao();
    } finally {
      if (mounted) setState(() => _ready = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      key: ValueKey(_api.usuario?.id),
      title: 'MovSeg',
      debugShowCheckedModeBanner: false,
      theme: buildDeepSeaTheme(),
      home: !_ready
          ? const Scaffold(body: Center(child: CircularProgressIndicator()))
          : (_api.isAuthenticated
              ? HomeShell(
                  api: _api,
                  onLogout: () => setState(() {}),
                )
              : LoginScreen(
                  api: _api,
                  onAuthenticated: () => setState(() {}),
                )),
    );
  }
}
