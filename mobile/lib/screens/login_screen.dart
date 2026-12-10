import 'package:flutter/material.dart';
import 'privacidade_screen.dart';

import '../services/api_client.dart';
import '../theme/deepsea_theme.dart';
import '../widgets/movseg_logo.dart';
import '../widgets/route_panel.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({
    super.key,
    required this.api,
    required this.onAuthenticated,
  });

  final MovSegApiClient api;
  final VoidCallback onAuthenticated;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _loginCtrl = TextEditingController();
  final _senhaCtrl = TextEditingController();
  bool _loading = false;
  bool _mostrarSenha = false;
  String? _erro;

  @override
  void dispose() {
    _loginCtrl.dispose();
    _senhaCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_loading || !(_formKey.currentState?.validate() ?? false)) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _loading = true;
      _erro = null;
    });
    try {
      await widget.api.login(_loginCtrl.text.trim(), _senhaCtrl.text);
      if (mounted) widget.onAuthenticated();
    } catch (erro) {
      if (!mounted) return;
      setState(() => _erro = erro.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final tema = Theme.of(context);
    return Scaffold(
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) => SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: ConstrainedBox(
              constraints: BoxConstraints(
                minHeight:
                    (constraints.maxHeight - 32).clamp(0.0, double.infinity),
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 460),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      RoutePanel(
                        padding: const EdgeInsets.fromLTRB(22, 16, 22, 22),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const MovSegLogo(
                              width: 92,
                              height: 56,
                              showBackground: false,
                            ),
                            const SizedBox(height: 16),
                            Semantics(
                              header: true,
                              child: Text(
                                'Acesso da equipe',
                                style: tema.textTheme.headlineMedium
                                    ?.copyWith(color: DeepSeaColors.accent),
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              'Entre para registrar evidências e acompanhar os móveis.',
                              style: tema.textTheme.bodyMedium?.copyWith(
                                color: DeepSeaColors.secondaryContainer,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                      Card(
                        margin: EdgeInsets.zero,
                        child: Padding(
                          padding: const EdgeInsets.all(18),
                          child: AutofillGroup(
                            child: Form(
                              key: _formKey,
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  if (_erro case final mensagem?) ...[
                                    Semantics(
                                      liveRegion: true,
                                      child: Container(
                                        padding: const EdgeInsets.all(12),
                                        decoration: BoxDecoration(
                                          color: DeepSeaColors.errorSurface,
                                          borderRadius:
                                              BorderRadius.circular(12),
                                        ),
                                        child: Text(
                                          mensagem,
                                          style: const TextStyle(
                                            color: DeepSeaColors.error,
                                          ),
                                        ),
                                      ),
                                    ),
                                    const SizedBox(height: 14),
                                  ],
                                  TextFormField(
                                    controller: _loginCtrl,
                                    enabled: !_loading,
                                    autofillHints: const [
                                      AutofillHints.username
                                    ],
                                    keyboardType: TextInputType.emailAddress,
                                    textInputAction: TextInputAction.next,
                                    autocorrect: false,
                                    validator: (valor) =>
                                        valor == null || valor.trim().isEmpty
                                            ? 'Informe seu e-mail ou matrícula.'
                                            : null,
                                    decoration: const InputDecoration(
                                      labelText: 'E-mail ou matrícula',
                                      prefixIcon:
                                          Icon(Icons.person_outline_rounded),
                                    ),
                                  ),
                                  const SizedBox(height: 13),
                                  TextFormField(
                                    controller: _senhaCtrl,
                                    enabled: !_loading,
                                    autofillHints: const [
                                      AutofillHints.password
                                    ],
                                    obscureText: !_mostrarSenha,
                                    enableSuggestions: false,
                                    autocorrect: false,
                                    textInputAction: TextInputAction.done,
                                    onFieldSubmitted: (_) => _submit(),
                                    validator: (valor) =>
                                        valor == null || valor.isEmpty
                                            ? 'Informe sua senha.'
                                            : null,
                                    decoration: InputDecoration(
                                      labelText: 'Senha',
                                      prefixIcon: const Icon(
                                          Icons.lock_outline_rounded),
                                      suffixIcon: IconButton(
                                        tooltip: _mostrarSenha
                                            ? 'Ocultar senha'
                                            : 'Mostrar senha',
                                        onPressed: () => setState(
                                          () => _mostrarSenha = !_mostrarSenha,
                                        ),
                                        icon: Icon(
                                          _mostrarSenha
                                              ? Icons.visibility_off_outlined
                                              : Icons.visibility_outlined,
                                        ),
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 16),
                                  FilledButton.icon(
                                    onPressed: _loading ? null : _submit,
                                    icon: _loading
                                        ? const SizedBox.square(
                                            dimension: 16,
                                            child: CircularProgressIndicator(
                                              strokeWidth: 2,
                                            ),
                                          )
                                        : const Icon(
                                            Icons.arrow_forward_rounded),
                                    label:
                                        Text(_loading ? 'Entrando…' : 'Entrar'),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        'Móveis Matos & Lopes',
                        style: tema.textTheme.bodySmall
                            ?.copyWith(color: DeepSeaColors.onSurfaceVariant),
                        textAlign: TextAlign.center,
                      ),
                      TextButton(
                        onPressed: () => PrivacidadeScreen.abrir(context),
                        child: const Text('Política de privacidade'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
