import 'dart:io';

import 'package:movseg_mobile/services/publicacao.dart';

Future<void> main(List<String> args) async {
  final env = Platform.environment;
  if (args.length != 1 ||
      !{'appbundle', 'ipa'}.contains(args.first) ||
      !configuracaoValida(env['API_URL'] ?? '', env['PRIVACY_URL'] ?? '',
          env['PRIVACY_CONTACT'] ?? '')) {
    stderr.writeln('Use dart tool/release.dart appbundle ou ipa com API_URL, '
        'PRIVACY_URL (HTTPS) e PRIVACY_CONTACT (e-mail).');
    exitCode = 64;
    return;
  }
  final build = await Process.start(
    Platform.isWindows ? 'flutter.bat' : 'flutter',
    [
      'build',
      args.first,
      '--release',
      if (env['MOVSEG_METRICAS'] == 'true')
        '--dart-define=MOVSEG_METRICAS=true',
      for (final key in ['API_URL', 'PRIVACY_URL', 'PRIVACY_CONTACT'])
        '--dart-define=$key=${env[key]}',
    ],
    mode: ProcessStartMode.inheritStdio,
  );
  exitCode = await build.exitCode;
}
