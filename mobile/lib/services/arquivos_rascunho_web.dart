import 'package:image_picker/image_picker.dart';

Future<Stream<List<int>> Function()> guardarArquivo(
  String id,
  XFile fonte,
  int tamanho,
) async =>
    fonte.openRead;

Stream<List<int>> lerArquivo(String id, int tamanho) =>
    Stream.error(StateError('A mídia precisa ser selecionada novamente.'));

Future<void> apagarArquivo(String id) async {}
