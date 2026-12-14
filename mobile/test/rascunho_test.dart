import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:movseg_mobile/models/movseg_models.dart';
import 'package:movseg_mobile/screens/novo_registro_screen.dart';
import 'package:movseg_mobile/services/api_client.dart';

final timeline = TimelineUnidade.fromJson({
  'unidade': {
    'id': 'u',
    'numeroSerie': 'S',
    'loteFabricacao': 'L',
    'ordemProducao': 'OP',
    'codigoQr': 'Q',
    'chainId': 'C',
    'statusAtual': 'EM_FABRICACAO',
    'totalMarcos': 0,
    'totalEvidencias': 0,
    'cadeiaIntegra': true,
    'produto': {
      'id': 'P',
      'sku': 'S',
      'nome': 'Mesa',
      'linhaProducao': 'Linha'
    },
  },
  'auditoria': {
    'unidadeId': 'u',
    'codigoQr': 'Q',
    'chainId': 'C',
    'merkleRoot': '',
    'cadeiaIntegra': true,
    'totalMarcos': 0,
    'totalEvidencias': 0,
  },
});

void main() {
  const chave = 'coleta_1_u_FABRICACAO';
  testWidgets('não sobrescreve rascunho ilegível ao sair da tela',
      (tester) async {
    FlutterSecureStorage.setMockInitialValues({chave: '{incompleto'});
    final api = MovSegApiClient(
        criarCliente: () => MockClient((_) async => http.Response(
            jsonEncode({
              'usuario': {
                'id': '1',
                'nome': 'Teste',
                'email': 'teste@example.test',
                'matriculaOuClientId': '1',
                'perfil': 'OPERADOR_FABRICA',
              },
              'token': 'token',
              'refreshToken': 'refresh',
            }),
            200)));
    await api.login('1', 'senha');
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: NovoRegistroScreen(
      api: api,
      timeline: timeline,
      onRegistrado: () => fail('envio indevido'),
    ))));
    await tester.pumpAndSettle();
    expect(find.textContaining('rascunho foi preservado'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
    await tester.pumpAndSettle();
    expect(await MovSegApiClient.secureStorage.read(key: chave), '{incompleto');
  });

  test('checklist inconsistente produz erro de formato controlado', () {
    expect(
        () => ChecklistModeloItem.fromJson({'item': 1}), throwsFormatException);
    expect(() => ChecklistModeloItem.fromJson(null), throwsFormatException);
  });
}
