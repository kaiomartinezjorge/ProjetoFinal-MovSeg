import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:cryptography/cryptography.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path_provider/path_provider.dart';

import 'api_client.dart';

const _bloco = 256 * 1024;
const _chaveId = 'movseg_draft_media_v1';
final _algoritmo = AesGcm.with256bits();
Future<SecretKey>? _chave;

Future<SecretKey> _obterChave() => _chave ??= _carregarChave().onError(
      (Object erro, StackTrace stack) {
        _chave = null;
        Error.throwWithStackTrace(erro, stack);
      },
    );

Future<SecretKey> _carregarChave() async {
  final existente = await MovSegApiClient.secureStorage.read(key: _chaveId);
  if (existente != null) return SecretKey(base64Decode(existente));
  final nova = await _algoritmo.newSecretKey();
  await MovSegApiClient.secureStorage.write(
    key: _chaveId,
    value: base64Encode(await nova.extractBytes()),
  );
  return nova;
}

Future<File> _arquivo(String id) async {
  if (!RegExp(r'^[a-f0-9-]{36}$').hasMatch(id)) {
    throw ArgumentError('Identificador inválido.');
  }
  final diretorio = await getApplicationSupportDirectory();
  final pasta = await Directory(
    '${diretorio.path}${Platform.pathSeparator}coletas',
  ).create(recursive: true);
  return File('${pasta.path}${Platform.pathSeparator}$id.bin');
}

Future<Stream<List<int>> Function()> guardarArquivo(
  String id,
  XFile fonte,
  int tamanho,
) async {
  final chave = await _obterChave();
  final destino = await _arquivo(id);
  final temporario = File('${destino.path}.part');
  try {
    final saida = await temporario.open(mode: FileMode.write);
    try {
      for (int posicao = 0; posicao < tamanho; posicao += _bloco) {
        final fim = min(tamanho, posicao + _bloco);
        final dados = await fonte
            .openRead(posicao, fim)
            .fold<List<int>>([], (total, parte) => total..addAll(parte));
        if (dados.length != fim - posicao) throw const FileSystemException();
        final caixa = await _algoritmo.encrypt(
          dados,
          secretKey: chave,
          aad: utf8.encode('$id:$posicao:$tamanho'),
        );
        await saida.writeFrom(caixa.concatenation());
      }
      await saida.flush();
    } finally {
      await saida.close();
    }
    await temporario.rename(destino.path);
  } finally {
    if (await temporario.exists()) await temporario.delete();
  }
  return () => lerArquivo(id, tamanho);
}

Stream<List<int>> lerArquivo(String id, int tamanho) async* {
  final chave = await _obterChave();
  final arquivo = await _arquivo(id);
  final entrada = await arquivo.open();
  try {
    for (int posicao = 0; posicao < tamanho; posicao += _bloco) {
      final comprimento = min(tamanho - posicao, _bloco);
      final bytes = await entrada.read(comprimento + 28);
      if (bytes.length != comprimento + 28) throw const FileSystemException();
      final caixa = SecretBox.fromConcatenation(
        bytes,
        nonceLength: 12,
        macLength: 16,
      );
      yield await _algoritmo.decrypt(
        caixa,
        secretKey: chave,
        aad: utf8.encode('$id:$posicao:$tamanho'),
      );
    }
  } finally {
    await entrada.close();
  }
}

Future<void> apagarArquivo(String id) async {
  final arquivo = await _arquivo(id);
  if (await arquivo.exists()) await arquivo.delete();
}
