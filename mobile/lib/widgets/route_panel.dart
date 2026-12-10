import 'package:flutter/material.dart';

import '../theme/deepsea_theme.dart';

class RoutePanel extends StatelessWidget {
  const RoutePanel({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(20),
  });

  final Widget child;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(22),
      child: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.bottomLeft,
            end: Alignment.topRight,
            colors: [DeepSeaColors.primary, DeepSeaColors.primaryContainer],
          ),
        ),
        child: Stack(
          children: [
            const Positioned.fill(
              child: CustomPaint(painter: _RouteLines()),
            ),
            Padding(padding: padding, child: child),
          ],
        ),
      ),
    );
  }
}

class _RouteLines extends CustomPainter {
  const _RouteLines();

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width, 0);
    final stroke = Paint()
      ..color = DeepSeaColors.clay.withAlpha(35)
      ..style = PaintingStyle.stroke;
    for (final radius in <double>[32, 54, 78, 104]) {
      canvas.drawCircle(center, radius, stroke);
    }
  }

  @override
  bool shouldRepaint(covariant _RouteLines oldDelegate) => false;
}
