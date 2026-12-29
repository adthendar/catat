part of 'main.dart';

const _tabs = [
  ('Beranda', Icons.home_rounded, yellow),
  ('Kalender', Icons.calendar_month_rounded, lilac),
  ('Catet', Icons.add_rounded, yellow),
  ('Dompet', Icons.account_balance_wallet_rounded, teal),
  ('Insight', Icons.bar_chart_rounded, coral),
];

class _CikoBar extends StatefulWidget {
  const _CikoBar(this.selected, this.onTap);
  final int selected;
  final ValueChanged<int> onTap;
  @override
  State<_CikoBar> createState() => _CikoBarState();
}

class _CikoBarState extends State<_CikoBar>
    with SingleTickerProviderStateMixin {
  late final hop = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 300),
  );
  int tapped = -1;

  @override
  void dispose() {
    hop.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final reduced = MediaQuery.disableAnimationsOf(context);
    final scheme = Theme.of(context).colorScheme;
    return NavigationBar(
      height: 82,
      indicatorColor: Colors.transparent,
      animationDuration: reduced
          ? Duration.zero
          : const Duration(milliseconds: 180),
      selectedIndex: widget.selected,
      onDestinationSelected: (i) {
        tapped = i;
        if (!reduced) hop.forward(from: 0);
        widget.onTap(i);
      },
      destinations: [
        for (final (i, tab) in _tabs.indexed)
          NavigationDestination(
            label: tab.$1,
            icon: AnimatedBuilder(
              animation: hop,
              child: CustomPaint(
                painter: _CikoBadge(
                  i,
                  widget.selected == i || i == 2
                      ? tab.$3
                      : Color.alphaBlend(
                          tab.$3.withValues(alpha: night(context) ? .22 : .29),
                          scheme.surface,
                        ),
                  widget.selected == i,
                ),
                child: SizedBox(
                  width: 50,
                  height: 40,
                  child: Padding(
                    padding: EdgeInsets.only(top: i == 2 ? 5 : 0),
                    child: Icon(
                      tab.$2,
                      size: i == 2 ? 29 : 22,
                      color: widget.selected == i || i == 2
                          ? ink
                          : scheme.onSurface,
                    ),
                  ),
                ),
              ),
              builder: (_, child) {
                if (reduced || tapped != i || hop.isCompleted) return child!;
                final t = hop.value;
                final lift = math.sin(math.pi * t);
                return Transform.translate(
                  offset: Offset(0, -4 * lift),
                  child: Transform.rotate(
                    angle: .14 * math.sin(2 * math.pi * t),
                    child: Transform.scale(scale: 1 + .08 * lift, child: child),
                  ),
                );
              },
            ),
          ),
      ],
    );
  }
}

class _CikoBadge extends CustomPainter {
  const _CikoBadge(this.index, this.color, this.active);
  final int index;
  final Color color;
  final bool active;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = color;
    canvas.translate(size.width / 2, size.height / 2);
    if (index == 2) {
      // Ciko's three red feathers peek out above the add button.
      paint.color = const Color(0xffff6046);
      canvas.drawPath(
        Path()
          ..moveTo(-10, -9)
          ..cubicTo(-18, -17, -9, -21, -5, -16)
          ..cubicTo(-6, -24, 5, -24, 5, -16)
          ..cubicTo(12, -22, 17, -14, 10, -9)
          ..close(),
        paint,
      );
      paint.color = color;
      canvas.translate(0, 3);
    } else {
      canvas.rotate(index.isEven ? -.12 : .12);
      if (!active) canvas.scale(.88);
    }
    final shape = Path()
      ..moveTo(-23, 2)
      ..cubicTo(-23, -13, -10, -17, 2, -17)
      ..cubicTo(17, -17, 24, -9, 23, 4)
      ..cubicTo(22, 16, 9, 17, -4, 17)
      ..cubicTo(-18, 17, -25, 12, -23, 2)
      ..close();
    canvas.drawPath(shape, paint);
    if (active || index == 2) {
      paint.color = const Color(0x99ffffff);
      canvas.drawOval(const Rect.fromLTWH(-15, -12, 7, 3), paint);
    }
  }

  @override
  bool shouldRepaint(_CikoBadge old) =>
      old.color != color || old.index != index || old.active != active;
}
