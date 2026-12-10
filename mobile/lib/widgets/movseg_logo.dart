import 'package:flutter/material.dart';

class MovSegLogo extends StatelessWidget {
  const MovSegLogo({
    super.key,
    required this.width,
    required this.height,
    this.showBackground = true,
  });

  final double width;
  final double height;
  final bool showBackground;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: 'MovSeg',
      container: true,
      excludeSemantics: true,
      child: Container(
        width: width,
        height: height,
        decoration: showBackground
            ? BoxDecoration(
                color: const Color(0xFF020D1C),
                borderRadius: BorderRadius.circular(8),
              )
            : null,
        child: const FittedBox(
          child: SizedBox(
            width: 144,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                CustomPaint(size: Size(90, 44), painter: _MovSegMark()),
                SizedBox(height: 4),
                Text.rich(
                  TextSpan(
                    text: 'mov',
                    children: [
                      TextSpan(
                        text: 'seg',
                        style: TextStyle(color: Color(0xFF11ACC2)),
                      ),
                    ],
                  ),
                  style: TextStyle(
                    color: Color(0xFFF7F5EB),
                    fontSize: 32,
                    fontWeight: FontWeight.w600,
                    height: 1.1,
                  ),
                  textScaler: TextScaler.noScaling,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _MovSegMark extends CustomPainter {
  const _MovSegMark();

  @override
  void paint(Canvas canvas, Size size) {
    final stroke = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 15
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    const left = Offset(8, 35);
    const peak = Offset(29, 9);
    const center = Offset(50, 35);
    const right = Offset(82, 9);

    canvas.drawLine(
        right, const Offset(82, 35), stroke..color = const Color(0xFF0D4058));
    canvas.drawPath(
      Path()
        ..moveTo(left.dx, left.dy)
        ..lineTo(peak.dx, peak.dy)
        ..lineTo(center.dx, center.dy),
      stroke..color = const Color(0xFF0E4B66),
    );
    canvas.drawLine(center, right, stroke..color = const Color(0xFF11ACC2));
  }

  @override
  bool shouldRepaint(covariant _MovSegMark oldDelegate) => false;
}
