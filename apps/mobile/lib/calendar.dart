part of 'main.dart';

class CashCalendar extends StatelessWidget {
  final DateTime date;
  final List<Json> rows, due;
  final ValueChanged<DateTime> pick;
  const CashCalendar({
    super.key,
    required this.date,
    required this.rows,
    required this.due,
    required this.pick,
  });
  @override
  Widget build(BuildContext context) {
    final first = DateTime(date.year, date.month),
        count = DateTime(date.year, date.month + 1, 0).day;
    final incoming = List.filled(count + 1, 0), out = List.filled(count + 1, 0);
    final active = <int>{};
    for (final r in rows) {
      final i = DateTime.parse(r['date']).day;
      active.add(i);
      final n = r['amount'] as int;
      if (n < 0) {
        out[i] -= n;
      } else {
        incoming[i] += n;
      }
    }
    final peak = out.reduce(math.max);
    const shades = [
      Color(0xfffff0e3),
      Color(0xffffd3aa),
      Color(0xffffa979),
      Color(0xffff835d),
    ];
    void move(int step) {
      final d = DateTime(date.year, date.month + step);
      if (d.year >= 2000 && d.year <= 2100) pick(d);
    }

    Widget cell(int i) {
      if (i < 1 || i > count) return const SizedBox.shrink();
      final d = DateTime(date.year, date.month, i), selected = i == date.day;
      final pending = due.any((a) => a['due'] == iso(d));
      final inc = incoming[i], spent = out[i];
      final short = NumberFormat.compact(locale: 'id_ID');
      return Semantics(
        button: true,
        selected: selected,
        label:
            '$i, keluar ${rp(spent)}, masuk ${rp(inc)}${pending ? ", jatuh tempo" : ""}',
        child: GestureDetector(
          onTap: () => pick(d),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 160),
            margin: const EdgeInsets.all(1.5),
            height: 60,
            decoration: BoxDecoration(
              color: spent > 0
                  ? shades[(4 * spent / peak).ceil() - 1]
                  : inc > 0
                  ? const Color(0xffd6f7cb)
                  : const Color(0xfff6f5fa),
              borderRadius: BorderRadius.circular(13),
              border: Border.all(
                width: 2,
                color: selected ? ink : Colors.transparent,
              ),
            ),
            child: ExcludeSemantics(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Column(
                  children: [
                    Text(
                      '$i',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        color: ink,
                        decoration: DateUtils.isSameDay(DateTime.now(), d)
                            ? TextDecoration.underline
                            : null,
                      ),
                    ),
                    Text(
                      spent > 0
                          ? '−${short.format(spent)}'
                          : inc > 0
                          ? '+${short.format(inc)}'
                          : ' ',
                      style: const TextStyle(fontSize: 10, color: ink),
                    ),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (inc > 0)
                          const Icon(
                            Icons.circle,
                            size: 7,
                            color: Color(0xff016f51),
                          ),
                        if (pending)
                          const Icon(
                            Icons.circle,
                            size: 7,
                            color: Color(0xff6438c6),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
    }

    return GestureDetector(
      onHorizontalDragEnd: (e) {
        if ((e.primaryVelocity ?? 0).abs() > 250) {
          move(e.primaryVelocity! < 0 ? 1 : -1);
        }
      },
      child: Column(
        children: [
          Row(
            children: [
              IconButton(
                tooltip: 'Bulan lalu',
                onPressed: () => move(-1),
                icon: const Icon(Icons.chevron_left),
              ),
              Expanded(
                child: TextButton(
                  onPressed: () async {
                    final d = await showDatePicker(
                      context: context,
                      firstDate: DateTime(2000),
                      lastDate: DateTime(2100, 12, 31),
                      initialDate: date,
                    );
                    if (context.mounted && d != null) pick(d);
                  },
                  child: Text(DateFormat('MMMM yyyy', 'id_ID').format(date)),
                ),
              ),
              IconButton(
                tooltip: 'Bulan depan',
                onPressed: () => move(1),
                icon: const Icon(Icons.chevron_right),
              ),
            ],
          ),
          const Wrap(
            alignment: WrapAlignment.center,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Icon(Icons.square_rounded, size: 12, color: coral),
              Text(' Keluar   '),
              Icon(Icons.circle, size: 10, color: Color(0xff016f51)),
              Text(' Masuk   '),
              Icon(Icons.circle, size: 10, color: Color(0xff6438c6)),
              Text(' Jatuh tempo'),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              for (final s in 'Sen Sel Rab Kam Jum Sab Min'.split(' '))
                Expanded(
                  child: Center(
                    child: Text(s, style: const TextStyle(fontSize: 12)),
                  ),
                ),
            ],
          ),
          for (int start = 2 - first.weekday; start <= count; start += 7)
            Row(
              children: [
                for (int j = 0; j < 7; j++) Expanded(child: cell(start + j)),
              ],
            ),
          TextButton(
            onPressed: () => pick(DateTime.now()),
            child: const Text('Ke hari ini'),
          ),
          if (active.isNotEmpty)
            Text(
              '${active.length} hari tercatat · ${out.where((n) => n > 0).length} hari belanja',
            ),
          for (final a in due.where((a) => a['due'] == iso(date)))
            ListTile(
              leading: const Icon(Icons.event, color: Color(0xff6438c6)),
              title: Text(a['name']),
              subtitle: const Text('Jatuh tempo'),
            ),
        ],
      ),
    );
  }
}

int? calculateCash(String left, String right, String op) {
  final a = int.tryParse(left), b = int.tryParse(right);
  if (a == null ||
      b == null ||
      a < 0 ||
      b < 0 ||
      a > 999999999999 ||
      b > 999999999999) {
    return null;
  }
  final value = switch (op) {
    '+' => a + b,
    '−' => a - b,
    '×' => b != 0 && a > 999999999999 ~/ b ? -1 : a * b,
    '÷' => b == 0 || a % b != 0 ? -1 : a ~/ b,
    _ => -1,
  };
  return value < 0 || value > 999999999999 ? null : value;
}

Future<int?> cashDialog(BuildContext context, String initial) {
  var left = initial, right = '', op = '+';
  return showDialog<int>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, refresh) {
        final result = calculateCash(left, right, op);
        Widget operand(
          String label,
          String value,
          ValueChanged<String> change,
        ) => TextFormField(
          initialValue: value.isEmpty ? '' : digits(int.parse(value)),
          keyboardType: TextInputType.number,
          inputFormatters: [RupiahFormatter()],
          decoration: InputDecoration(labelText: label),
          onChanged: (s) => refresh(() => change(s.replaceAll('.', ''))),
        );
        return AlertDialog(
          title: const Text('Kalkulator rupiah'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                operand('Nilai awal', left, (v) => left = v),
                const SizedBox(height: 12),
                SwitchBar(
                  options: const {'+': '+', '−': '−', '×': '×', '÷': '÷'},
                  value: op,
                  onSelect: (v) => refresh(() => op = v),
                ),
                const SizedBox(height: 12),
                operand('Nilai kedua', right, (v) => right = v),
                const SizedBox(height: 12),
                Text(
                  result != null
                      ? rp(result)
                      : left.isEmpty || right.isEmpty
                      ? 'Lengkapi kedua nilai'
                      : 'Periksa hasil dalam rupiah bulat',
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Batal'),
            ),
            FilledButton(
              onPressed: result == null
                  ? null
                  : () => Navigator.pop(ctx, result),
              child: const Text('Pakai hasil'),
            ),
          ],
        );
      },
    ),
  );
}
