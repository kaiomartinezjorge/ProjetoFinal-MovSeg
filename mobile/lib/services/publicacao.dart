bool configuracaoValida(String api, String politica, String contato) {
  bool https(String valor, {bool origem = false}) {
    final uri = Uri.tryParse(valor);
    return uri != null &&
        uri.scheme == 'https' &&
        uri.host.isNotEmpty &&
        uri.userInfo.isEmpty &&
        !uri.hasFragment &&
        !uri.hasQuery &&
        (!origem || uri.path.isEmpty || uri.path == '/');
  }

  return https(api, origem: true) &&
      https(politica) &&
      RegExp(r'^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$').hasMatch(contato);
}
