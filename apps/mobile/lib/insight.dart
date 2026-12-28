part of 'main.dart';

const chartColors = [
  Color(0xffff895f),
  Color(0xff9785f6),
  Color(0xff41cebd),
  yellow,
  Color(0xffacd55d),
  Color(0xfffa9dc0),
  Color(0xff82c5ff),
  Color(0xffdcc6ff),
];

class ExpenseRing extends CustomPainter {
  final List<double> fractions;
  final int selected;
  ExpenseRing(this.fractions, this.selected);
  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 260);
    if (fractions.isEmpty) {
      canvas.drawCircle(
        const Offset(130, 130),
        106,
        Paint()
          ..color = const Color(0xffe1dbcf)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 28,
      );
      return;
    }
    double start = -math.pi / 2;
    const tau = math.pi * 2;
    const center = Offset(130, 130);
    Offset pt(double r, double a) => center + Offset.fromDirection(a, r);
    for (int i = 0; i < fractions.length; i++) {
      final width = tau * fractions[i];
      final gap = math.min(.032, width * .12),
          a = start + gap,
          b = start + width - gap;
      final r = math.min(14.0, (b - a) * 36);
      final path = Path()
        ..arcTo(
          Rect.fromCircle(center: center, radius: 120),
          a + r / 120,
          b - a - 2 * r / 120,
          true,
        );
      void curve(Offset c, Offset p) =>
          path.quadraticBezierTo(c.dx, c.dy, p.dx, p.dy);
      void line(Offset p) => path.lineTo(p.dx, p.dy);
      curve(pt(120, b), pt(120 - r, b));
      line(pt(92 + r, b));
      curve(pt(92, b), pt(92, b - r / 92));
      path.arcTo(
        Rect.fromCircle(center: center, radius: 92),
        b - r / 92,
        -(b - a - 2 * r / 92),
        false,
      );
      curve(pt(92, a), pt(92 + r, a));
      line(pt(120 - r, a));
      curve(pt(120, a), pt(120, a + r / 120));
      path.close();
      final opacity = selected < 0 || i == selected ? 1.0 : .32;
      canvas.drawPath(
        path,
        Paint()
          ..color = chartColors[i % chartColors.length].withValues(
            alpha: opacity,
          ),
      );
      canvas.drawPath(
        path,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = math.min(2.0, width * 20)
          ..color = ink.withValues(alpha: opacity),
      );
      start += width;
    }
  }

  @override
  bool shouldRepaint(ExpenseRing old) =>
      old.selected != selected || old.fractions != fractions;
}

class InsightView extends StatefulWidget {
  final DateTime date;
  final List<Json> rows;
  final ValueChanged<DateTime> onMonth;
  const InsightView({
    super.key,
    required this.date,
    required this.rows,
    required this.onMonth,
  });
  @override
  State<InsightView> createState() => _InsightViewState();
}

class _InsightViewState extends State<InsightView> {
  String? chosen;
  @override
  Widget build(BuildContext context) {
    final d = widget.date,
        prior = DateTime(widget.date.year, widget.date.month - 1);
    final current = iso(d).substring(0, 7),
        previous = iso(prior).substring(0, 7);
    final totals = <String, int>{};
    int now = 0, then = 0, income = 0;
    for (final r in widget.rows) {
      final n = -(r['amount'] as int);
      if (n < 0 && r['date'].startsWith(current)) {
        income -= n;
      }
      if (n <= 0) continue;
      if (r['date'].startsWith(previous) &&
          (iso(d).substring(0, 7) != iso(DateTime.now()).substring(0, 7) ||
              DateTime.parse(r['date']).day <= DateTime.now().day)) {
        then += n;
      }
      if (r['date'].startsWith(current)) {
        now += n;
        totals.update(r['category'], (v) => v + n, ifAbsent: () => n);
      }
    }
    final items = totals.entries.toList()
      ..sort((a, b) => b.value.compareTo(a.value));
    final selected = items.indexWhere((e) => e.key == chosen);
    final delta = then == 0 ? 0 : ((now - then) * 100 / then).round();
    final previousName = DateFormat.MMMM('id_ID').format(prior);
    final comparison = then == 0
        ? 'Belum ada data pembanding'
        : delta == 0
        ? 'Sama dengan $previousName'
        : '${delta.abs()}% ${delta > 0 ? 'naik' : 'turun'} dari $previousName';
    String percentage(int n) =>
        '${NumberFormat('#,##0.#', 'id_ID').format(n * 100 / now)}%';
    void shift(int n) {
      chosen = null;
      widget.onMonth(DateTime(d.year, d.month + n));
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            IconButton(
              tooltip: 'Bulan lalu',
              onPressed: () => shift(-1),
              icon: const Icon(Icons.chevron_left),
            ),
            Flexible(
              child: FittedBox(
                child: Text(DateFormat.yMMMM('id_ID').format(d), style: title),
              ),
            ),
            IconButton(
              tooltip: 'Bulan depan',
              onPressed: () => shift(1),
              icon: const Icon(Icons.chevron_right),
            ),
          ],
        ),
        Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 252),
            child: AspectRatio(
              aspectRatio: 1,
              child: GestureDetector(
                onTap: () => setState(() => chosen = null),
                child: CustomPaint(
                  painter: ExpenseRing(
                    items.map((e) => e.value / now).toList(),
                    selected,
                  ),
                  child: Center(
                    child: FractionallySizedBox(
                      widthFactor: .64,
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            (selected < 0
                                    ? 'Total pengeluaran'
                                    : items[selected].key)
                                .toUpperCase(),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 12,
                              letterSpacing: 1,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          FittedBox(
                            child: Text(
                              rp(selected < 0 ? now : items[selected].value),
                              style: title.copyWith(fontSize: 29),
                            ),
                          ),
                          Text(
                            selected < 0
                                ? comparison
                                : '${percentage(items[selected].value)} dari pengeluaran',
                            textAlign: TextAlign.center,
                            style: const TextStyle(fontSize: 13),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
        Row(
          children: [
            Expanded(child: AmountBox('Masuk', income, Colors.teal)),
            const SizedBox(width: 10),
            Expanded(child: AmountBox('Selisih', income - now, lilac)),
          ],
        ),
        const SizedBox(height: 18),
        const Text('Per kategori', style: title),
        if (items.isEmpty) const Text('Belum ada pengeluaran bulan ini.'),
        for (int i = 0; i < items.length; i++)
          ListTile(
            selected: i == selected,
            selectedColor: Theme.of(context).colorScheme.onSecondaryContainer,
            selectedTileColor: Theme.of(context).colorScheme.secondaryContainer,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(14),
            ),
            leading: Container(
              width: 12,
              height: 12,
              decoration: BoxDecoration(
                color: chartColors[i % chartColors.length],

                borderRadius: BorderRadius.circular(9),
              ),
            ),
            title: Text(items[i].key),
            subtitle: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(percentage(items[i].value)),
                LinearProgressIndicator(
                  value: items[i].value / now,
                  color: chartColors[i % chartColors.length],
                  borderRadius: BorderRadius.circular(8),
                ),
              ],
            ),
            trailing: Text(
              rp(items[i].value),
              style: const TextStyle(fontWeight: FontWeight.bold),
            ),
            onTap: () =>
                setState(() => chosen = i == selected ? null : items[i].key),
          ),
      ],
    );
  }
}
