import 'package:flutter/material.dart';

class PrivacidadeScreen extends StatelessWidget {
  const PrivacidadeScreen({super.key});

  static void abrir(BuildContext context) => Navigator.of(context).push<void>(
        MaterialPageRoute(builder: (_) => const PrivacidadeScreen()),
      );

  @override
  Widget build(BuildContext context) {
    const url = String.fromEnvironment('PRIVACY_URL');
    const contato = String.fromEnvironment('PRIVACY_CONTACT');
    return Scaffold(
      appBar: AppBar(title: const Text('Privacidade')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            Text('Dados coletados',
                style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 8),
            const Text(
                'O MovSeg usa contas de trabalho para registrar vistorias. Fotos e vídeos são anexados pela equipe. O local é capturado quando você solicita a localização e concede a permissão.'),
            const SizedBox(height: 20),
            Text('Seus direitos',
                style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 8),
            const Text(
                'Para solicitar acesso, correção ou exclusão da conta e dos dados, envie um e-mail ao responsável pelo MovSeg. Use o assunto “Privacidade MovSeg” e informe sua relação com a empresa. Evite anexar documentos. A equipe confirmará sua identidade e informará quais registros precisam ser mantidos e por quanto tempo.'),
            if (contato.isNotEmpty) const SelectableText(contato),
            if (const bool.fromEnvironment('MOVSEG_METRICAS'))
              const Text(
                  'O diagnóstico envia apenas a categoria e a contagem de falhas à API durante a sessão autenticada.'),
            if (url.isNotEmpty) ...[
              const SizedBox(height: 20),
              const Text('Política de privacidade completa'),
              const SelectableText(url),
            ],
          ],
        ),
      ),
    );
  }
}
