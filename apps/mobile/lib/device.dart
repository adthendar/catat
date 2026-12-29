part of 'main.dart';

const _device = MethodChannel('catet/device');
final _lock = ValueNotifier<bool?>(null);

class _PrivacyGate extends StatefulWidget {
  final Widget child;
  const _PrivacyGate({required this.child});
  @override
  State<_PrivacyGate> createState() => _PrivacyGateState();
}

class _PrivacyGateState extends State<_PrivacyGate>
    with WidgetsBindingObserver {
  bool locked = true, checking = false;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    load();
  }

  Future<void> load() async {
    final enabled =
        await const FlutterSecureStorage().read(key: 'app-lock') == '1';
    if (enabled) await _device.invokeMethod('privacy', true);
    if (mounted) {
      _lock.value = enabled;
      setState(() => locked = enabled);
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (_lock.value == true && state == AppLifecycleState.paused && mounted) {
      setState(() => locked = true);
    }
  }

  Future<void> unlock() async {
    if (checking) return;
    checking = true;
    try {
      if (await _device.invokeMethod<bool>('unlock') == true && mounted) {
        setState(() => locked = false);
      }
    } finally {
      checking = false;
    }
  }

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: [
      Offstage(
        offstage: locked,
        child: ExcludeFocus(excluding: locked, child: widget.child),
      ),
      if (locked)
        Material(
          color: Theme.of(context).colorScheme.surface,
          child: Center(
            child: _lock.value == null
                ? const CircularProgressIndicator()
                : FilledButton.icon(
                    onPressed: unlock,
                    icon: const Icon(Icons.lock_open),
                    label: const Text('Buka Catet!'),
                  ),
          ),
        ),
    ],
  );
}

int quickAmount(String text) {
  final tokens = RegExp(
    r'\b(rp\s*)?(\d+(?:\.\d{3})*(?:,\d+)?)\s*(ribu|rb|k|jt|juta)?\b',
  ).allMatches(text.toLowerCase()).toList();
  final priced = tokens.where((t) => t[1] != null || t[3] != null).toList();
  final values = priced.isNotEmpty
      ? priced
      : tokens.length == 1
      ? tokens
      : <RegExpMatch>[];
  if (values.length > 1 &&
      RegExp(
        r'\b(?:total|sisa|saldo|kembali|diskon|potongan|admin|bonus|gaji|masuk)\b|[+*/−\-]',
        caseSensitive: false,
      ).hasMatch(text)) {
    return 0;
  }
  if (values.length == 1 &&
      tokens.length > 1 &&
      tokens.any((t) => t[1] == null && t[3] == null && t[2]!.length >= 3)) {
    return 0;
  }
  int sum = 0;
  for (final value in values) {
    final scale = switch (value[3]) {
      'jt' || 'juta' => 6,
      null => 0,
      _ => 3,
    };
    final parts = value[2]!.replaceAll('.', '').split(',');
    final fraction = (parts.length == 2 ? parts.last : '').padRight(scale, '0');
    if (fraction.substring(scale).replaceAll('0', '').isNotEmpty) {
      return 0;
    }
    final amount = int.tryParse(parts.first + fraction.substring(0, scale));
    if (amount == null || amount > 999999999999 - sum) {
      return 0;
    }
    sum += amount;
  }
  return sum;
}

Map<String, String> suggestEntry(String raw, bool receipt, List<Json> wallets) {
  final lower = raw.toLowerCase();
  final lines = raw.trim().split('\n');
  final total = lines
      .where(
        (l) => RegExp(
          r'\b(total|jumlah|dibayar|nominal)\b',
          caseSensitive: false,
        ).hasMatch(l),
      )
      .lastOrNull;
  final match = RegExp(
    r'(\d[\d.,]*)\s*(ribu|rb|k\b|juta|jt)?',
    caseSensitive: false,
  ).firstMatch(receipt ? (total ?? '') : raw);
  final scale = switch (match?.group(2)?.toLowerCase()) {
    'jt' || 'juta' => 1000000,
    null => 1,
    _ => 1000,
  };
  final num = double.tryParse(
    (match?.group(1) ?? '').replaceAll('.', '').replaceAll(',', '.'),
  );
  final amount = receipt ? ((num ?? 0) * scale).round() : quickAmount(raw);
  final w = wallets
      .where((w) => lower.contains(w['name'].toString().toLowerCase()))
      .firstOrNull;
  final income = !receipt && RegExp('masuk|gaji|bonus').hasMatch(lower);
  return {
    'name': lines.first.characters.take(70).toString(),
    'flow': income ? 'in' : 'out',
    'purpose': income
        ? 'Gaji'
        : RegExp('bakso|makan|kopi|nasi|ayam').hasMatch(lower)
        ? 'Makan'
        : RegExp('bensin|parkir|ojek').hasMatch(lower)
        ? 'Transportasi'
        : 'Belanja',
    if (amount > 0 && amount <= 999999999999) 'amount': '$amount',
    if (w != null) 'wallet': w['id'],
  };
}

extension _Capture on _DashboardState {
  Future<void> quickNote() async {
    if (wallets.isEmpty) {
      await wallet();
      return;
    }
    final input = await sheet('Kilat · satu kategori', {
      'text': 'Contoh: Bakso 15rb, es teh 5rb',
    });
    if (!mounted || input == null) {
      return;
    }
    final raw = input['text'] as String;
    if (RegExp(
      'transfer|pinjam|titip|utang',
      caseSensitive: false,
    ).hasMatch(raw)) {
      setErrorMessage('Gunakan menu transfer, utang atau titipan');
      return;
    }
    await createMoney('entry', suggestEntry(raw, false, wallets));
  }

  Future<void> capture(String method) async {
    if (method == 'speech' &&
        !await verify(
          'Dikte transaksi? Layanan suara perangkat dapat memproses audio secara online.',
        )) {
      return;
    }
    final value = await _device.invokeMethod<String>(method);
    if (!mounted) return;
    if (value == null || value.trim().isEmpty) {
      setErrorMessage('Belum ada teks yang bisa dibaca');
      return;
    }
    if (method == 'speech' &&
        RegExp(
          'transfer|pinjam|titip|utang',
          caseSensitive: false,
        ).hasMatch(value)) {
      setErrorMessage('Gunakan menu transfer atau titipan untuk transaksi ini');
      return;
    }
    await createMoney('entry', suggestEntry(value, method == 'scan', wallets));
  }

  String projectedBalance(int total) {
    int balance = total;
    for (final p in store.pending) {
      final c = jsonDecode(p['body']);
      switch (c['type']) {
        case 'entry':
          balance += (c['flow'] == 'in' ? 1 : -1) * (c['amount'] as int);
          break;
        case 'send':
          balance -= (c['amount'] as int) + (c['fee'] as int);
          break;
        case 'transfer':
          balance -= c['fee'] as int;
          break;
        case 'category':
          break;
        default:
          return 'Saldo terakhir tersinkron · periksa antrean';
      }
    }
    return 'Perkiraan bila semua diterima · ${rp(balance)}';
  }
}

List<int> reminderTimes(Json state, DateTime now) {
  final stamps = <int>{};
  for (final item in [
    ...?state['schedules'],
    ...?state['debts'],
    ...?state['plans'],
  ]) {
    if (item['closed'] == true ||
        item['left'] == 0 ||
        item['due'] == null ||
        (item['target'] != null && item['used'] == item['target'])) {
      continue;
    }
    final due = DateTime.parse(item['due']).add(const Duration(hours: 9));
    for (final offset in [7, 3, 1, 0]) {
      final alarm = due.subtract(Duration(days: offset));
      if (alarm.isAfter(now)) stamps.add(alarm.millisecondsSinceEpoch);
    }
  }
  return (stamps.toList()..sort()).take(60).toList();
}
