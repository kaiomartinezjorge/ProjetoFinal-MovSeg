import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:movseg_mobile/models/etapas.dart';
import 'package:movseg_mobile/services/api_client.dart';
import 'package:movseg_mobile/services/publicacao.dart';
import 'package:shared_preferences/shared_preferences.dart';

const chave = 'movseg_mobile_session';
const usuario = {
  'id': '1',
  'nome': 'Teste',
  'email': 'teste@example.test',
  'matriculaOuClientId': '1',
  'perfil': 'ENTREGADOR',
};

http.Response sessao(String token) => http.Response(
    jsonEncode({
      'usuario': usuario,
      'token': token,
      'refreshToken': 'r-$token',
    }),
    200);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() {
    SharedPreferences.setMockInitialValues({});
    FlutterSecureStorage.setMockInitialValues({
      chave: jsonEncode({'refreshToken': 'anterior', 'usuario': usuario}),
    });
  });

  test('rede indisponível preserva o segredo sem abrir a conta', () async {
    final api = MovSegApiClient(
        criarCliente: () => MockClient((_) async {
              throw http.ClientException('offline');
            }));
    await api.carregarSessao();
    expect(api.isAuthenticated, isFalse);
    expect(api.usuario, isNull);
    expect(await MovSegApiClient.secureStorage.read(key: chave), isNotNull);
  });

  test('rotaciona uma vez para duas requisições e limpa sessão revogada',
      () async {
    var renovacoes = 0;
    var expiracoes = 0;
    var revogada = false;
    final api = MovSegApiClient(
        criarCliente: () => MockClient((req) async {
              if (req.url.path.endsWith('/refresh')) {
                renovacoes++;
                return revogada
                    ? http.Response('', 401)
                    : sessao('t$renovacoes');
              }
              if (revogada || req.headers['Authorization'] != 'Bearer t2') {
                return http.Response('', 401);
              }
              return http.Response('[]', 200);
            }));
    api.onSessaoExpirada = () => expiracoes++;
    await api.carregarSessao();
    await Future.wait([api.listarUnidades(), api.listarUnidades()]);
    expect(renovacoes, 2);
    final raw = await MovSegApiClient.secureStorage.read(key: chave);
    expect(jsonDecode(raw!), {'refreshToken': 'r-t2'});
    revogada = true;
    await expectLater(api.listarUnidades(), throwsA(isA<MovSegApiError>()));
    expect(expiracoes, 1);
    expect(api.isAuthenticated, isFalse);
    expect(await MovSegApiClient.secureStorage.read(key: chave), isNull);
  });

  test('perfis de campo e inspeção respeitam as etapas', () {
    expect(EtapaColeta.values.where((e) => e.permite('ENTREGADOR')),
        EtapaColeta.values.skip(3));
    expect(EtapaColeta.values.where((e) => e.permite('INSPETOR')),
        [EtapaColeta.inspecao]);
    expect(EtapaColeta.values.any((e) => e.permite(null)), isFalse);
  });

  test('publicação exige API HTTPS, política e contato válidos', () {
    const api = 'https://api.example.test';
    const url = 'https://example.test/privacidade';
    const email = 'contato@example.test';
    expect(configuracaoValida(api, url, email), isTrue);
    expect(configuracaoValida('http://example.test', url, email), isFalse);
    expect(configuracaoValida(api, url, ''), isFalse);
    expect(configuracaoValida(api, '', email), isFalse);
  });
}
