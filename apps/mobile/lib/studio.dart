part of 'main.dart';

final styleChoice = ValueNotifier<int>(0);
const accents = [yellow, teal, lilac];
bool night(BuildContext context) =>
    Theme.of(context).brightness == Brightness.dark;
ThemeData nightTheme(int index) => ThemeData(
  brightness: Brightness.dark,
  fontFamily: 'Jakarta',
  scaffoldBackgroundColor: const Color(0xff181622),
  colorScheme: ColorScheme.fromSeed(
    seedColor: accents[index],
    brightness: Brightness.dark,
    surface: const Color(0xff242132),
  ),
  dialogTheme: const DialogThemeData(
    backgroundColor: Color(0xff332e47),
    surfaceTintColor: Colors.transparent,
  ),
  cardTheme: const CardThemeData(color: Color(0xff302b40)),
  bottomSheetTheme: const BottomSheetThemeData(
    backgroundColor: Color(0xff242132),
    modalBackgroundColor: Color(0xff242132),
  ),
  snackBarTheme: const SnackBarThemeData(
    behavior: SnackBarBehavior.floating,
    backgroundColor: Color(0xfff4efff),
    contentTextStyle: TextStyle(color: ink, fontWeight: FontWeight.w600),
    actionTextColor: Color(0xff543497),
  ),
  textButtonTheme: TextButtonThemeData(
    style: TextButton.styleFrom(foregroundColor: accents[index]),
  ),
  navigationBarTheme: const NavigationBarThemeData(
    backgroundColor: Color(0xff242132),
    height: 72,
  ),
  inputDecorationTheme: InputDecorationTheme(
    filled: true,
    fillColor: const Color(0xff332e47),
    border: OutlineInputBorder(
      borderRadius: BorderRadius.circular(16),
      borderSide: BorderSide.none,
    ),
  ),
  filledButtonTheme: FilledButtonThemeData(
    style: FilledButton.styleFrom(
      backgroundColor: accents[index],
      foregroundColor: ink,
      minimumSize: const Size(48, 46),
    ),
  ),
);

class _Alert extends StatelessWidget {
  final String message;
  const _Alert(this.message);
  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Semantics(
      liveRegion: true,
      child: Container(
        margin: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: scheme.errorContainer,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Row(
          children: [
            Icon(Icons.error_outline, color: scheme.onErrorContainer),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                message,
                style: TextStyle(
                  color: scheme.onErrorContainer,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class StyleControl extends StatelessWidget {
  const StyleControl({super.key});
  @override
  Widget build(BuildContext context) => IconButton(
    tooltip: 'Tampilan',
    icon: const Icon(Icons.palette_outlined),
    onPressed: () => showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) {
        String? warning;
        return StatefulBuilder(
          builder: (ctx, refresh) => SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: ValueListenableBuilder<int>(
                valueListenable: styleChoice,
                builder: (c, v, _) {
                  Future<void> update(int x) async {
                    styleChoice.value = x;
                    try {
                      await const FlutterSecureStorage().write(
                        key: 'catet-style',
                        value: '$x',
                      );
                    } catch (_) {
                      if (c.mounted) {
                        refresh(
                          () => warning = 'Tema hanya berlaku selama sesi ini',
                        );
                      }
                    }
                  }

                  return Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Text('Tampilan', style: title),
                      if (warning != null) _Alert(warning!),
                      const SizedBox(height: 18),
                      SwitchBar(
                        options: const {
                          '0': 'Sistem',
                          '1': 'Terang',
                          '2': 'Gelap',
                        },
                        value: '${v ~/ 3}',
                        onSelect: (s) => update(int.parse(s) * 3 + v % 3),
                      ),
                      const SizedBox(height: 16),
                      Wrap(
                        spacing: 8,
                        children: [
                          for (int i = 0; i < 3; i++)
                            ChoiceChip(
                              label: Text(['Madu', 'Mint', 'Lili'][i]),
                              avatar: CircleAvatar(backgroundColor: accents[i]),
                              selected: v % 3 == i,
                              onSelected: (_) => update(v ~/ 3 * 3 + i),
                            ),
                        ],
                      ),
                    ],
                  );
                },
              ),
            ),
          ),
        );
      },
    ),
  );
}

class CikoDancer extends StatefulWidget {
  final double width;
  const CikoDancer({super.key, required this.width});
  @override
  State<CikoDancer> createState() => _CikoDancerState();
}

class _CikoDancerState extends State<CikoDancer>
    with SingleTickerProviderStateMixin {
  late final AnimationController dance = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1150),
  );
  Timer? timer;
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    timer?.cancel();
    if (MediaQuery.disableAnimationsOf(context) ||
        !TickerMode.valuesOf(context).enabled) {
      dance.reset();
      return;
    }
    dance.forward(from: 0);
    timer = Timer.periodic(
      const Duration(seconds: 6),
      (_) => dance.forward(from: 0),
    );
  }

  @override
  void dispose() {
    timer?.cancel();
    dance.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: dance,
    child: SvgPicture.asset(
      'assets/ciko.svg',
      width: widget.width,
      semanticsLabel: 'Ciko',
    ),
    builder: (c, w) {
      final t = math.sin(math.pi * dance.value);
      return Transform.translate(
        offset: Offset(0, -7 * t),
        child: Transform.rotate(
          angle: .09 * t * math.sin(2 * math.pi * dance.value),
          alignment: Alignment.bottomCenter,
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              w!,
              Positioned(
                top: 6 - t * 18,
                right: 2,
                child: Opacity(
                  opacity: t.clamp(0, 1),
                  child: const Icon(Icons.auto_awesome, color: yellow),
                ),
              ),
            ],
          ),
        ),
      );
    },
  );
}

extension _Studio on _DashboardState {
  Widget sharedCenter(Json f) {
    final saving = list('plans')
        .where((p) => p['owner'] == null)
        .fold<int>(0, (a, p) => a + (p['held'] as int));
    return box(
      const Color(0xfff2edff),
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Uang bebas keluarga'),
          Text(rp(f['free']), style: title),
          const Text('Hanya data ruang ini. Dompet pribadi tetap terpisah.'),
          for (final item in [
            ('Tabungan bersama', rp(saving), 6),
            ('Tagihan hingga gajian', rp(f['bills']), 10),
            ('Anggaran aktif', '${(f['budgets'] as List).length}', 9),
            ('Aman hari ini', rp(f['daily']), 12),
          ])
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(item.$1),
              subtitle: Text(item.$2),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => switchTab(item.$3),
            ),
        ],
      ),
    );
  }

  Future<void> brief(String mode) async {
    final f = store.state['forecast'];
    String query = '';
    int step = 0;
    bool year = false;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (ctx) => StatefulBuilder(
        builder: (c, update) {
          final prefix = nowDate.substring(0, year ? 4 : 7);
          final rows = list('rows').where((r) => r['date'].startsWith(prefix));
          int income = 0, out = 0;
          final cats = <String, int>{}, days = <String>{};
          for (final r in rows) {
            final n = r['amount'] as int;
            days.add(r['date']);
            if (n < 0) {
              out -= n;
              cats.update(r['category'], (a) => a - n, ifAbsent: () => -n);
            } else {
              income += n;
            }
          }
          final top = cats.keys.toList()
            ..sort((a, b) => cats[b]!.compareTo(cats[a]!));
          final biggest = top.isEmpty
              ? 'Belum ada pengeluaran'
              : '${top.first} · ${rp(cats[top.first]!)}';
          final lines = [
            '${days.length} hari tercatat',
            'Pemasukan ${rp(income)}',
            'Terbesar di $biggest',
            'Selisih ${rp(income - out)}',
          ];
          final bills =
              list('schedules')
                  .where((a) => a['closed'] != true && a['flow'] == 'out')
                  .toList()
                ..sort((a, b) => a['due'].compareTo(b['due']));
          final debts = list('debts').where((a) => a['left'] > 0);
          final budgets = f['budgets'] as List;
          final checks = <String, bool>{
            if (income > 0) 'Pemasukan menutup pengeluaran': income >= out,
            if (wallets.isNotEmpty)
              'Dana hingga gajian mencukupi':
                  f['free'] >= f['floor'] + f['bills'] + f['loans'],
            if (budgets.isNotEmpty)
              'Dalam batas anggaran': budgets.every(
                (b) => b['spent'] <= b['limit'],
              ),
            if (bills.isNotEmpty || debts.isNotEmpty)
              'Tidak ada kewajiban lewat tanggal': [
                ...bills,
                ...debts,
              ].every((a) => a['due'].compareTo(nowDate) >= 0),
          };
          final category = top
              .where((k) => query.contains(k.toLowerCase()))
              .firstOrNull;
          final answer = RegExp('boros|terbesar').hasMatch(query)
              ? biggest
              : RegExp('aman|jatah').hasMatch(query)
              ? '${rp(f['daily'])} per hari'
              : query.contains('tagihan')
              ? bills.isEmpty
                    ? 'Tidak ada tagihan'
                    : '${bills.first['name']} · ${bills.first['due']}'
              : category != null
              ? rp(cats[category]!)
              : query.contains('masuk')
              ? rp(income)
              : query.contains('keluar')
              ? rp(out)
              : query.contains('selisih')
              ? rp(income - out)
              : 'Coba nama kategori, pengeluaran terbesar, tagihan atau jatah aman.';
          return SingleChildScrollView(
            padding: EdgeInsets.fromLTRB(
              22,
              8,
              22,
              28 + MediaQuery.viewInsetsOf(c).bottom,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(mode, style: title),
                Text(prefix),
                const SizedBox(height: 14),
                if (mode == 'Kesehatan') ...[
                  Text(
                    days.isEmpty || checks.length < 2
                        ? 'Data belum cukup'
                        : '${(100 * checks.values.where((v) => v).length / checks.length).round()} / 100',
                    style: title,
                  ),
                  const Text(
                    'Persentase indikator terpenuhi dengan bobot sama. Minimal dua indikator dan satu hari tercatat.',
                  ),
                  for (final e in checks.entries)
                    ListTile(
                      leading: Icon(
                        e.value
                            ? Icons.check_circle_outline
                            : Icons.info_outline,
                      ),
                      title: Text(e.key),
                    ),
                ] else if (mode == 'Tanya Ciko') ...[
                  TextField(
                    decoration: const InputDecoration(
                      labelText: 'Tanya catatan bulan ini',
                    ),
                    onChanged: (v) => update(() => query = v.toLowerCase()),
                  ),
                  const SizedBox(height: 16),
                  Text(answer),
                ] else ...[
                  TextButton(
                    onPressed: () => update(() {
                      year = !year;
                      step = 0;
                    }),
                    child: Text(year ? 'Lihat bulan ini' : 'Lihat tahun ini'),
                  ),
                  if (days.isEmpty)
                    const Text('Belum ada catatan.')
                  else ...[
                    const Center(child: CikoDancer(width: 120)),
                    Text(
                      lines[step],
                      style: title,
                      textAlign: TextAlign.center,
                    ),
                    FilledButton(
                      onPressed: () => update(() => step = (step + 1) % 4),
                      child: Text(step == 3 ? 'Ulangi' : 'Lanjut'),
                    ),
                  ],
                ],
              ],
            ),
          );
        },
      ),
    );
  }
}

extension _Extras on _DashboardState {
  String get favoritesKey => 'fav-${store.me?['id']}-${store.sid}';
  Future<List<String>> favorites() async {
    final raw = await const FlutterSecureStorage().read(key: favoritesKey);
    return raw == null ? <String>[] : (jsonDecode(raw) as List).cast<String>();
  }

  Future<void> favorite(String ref) async {
    final key = favoritesKey;
    final ids = await favorites();
    if (!ids.remove(ref)) {
      ids.insert(0, ref);
    }
    await const FlutterSecureStorage().write(key: key, value: jsonEncode(ids));
    if (mounted) {
      setErrorMessage(
        ids.contains(ref) ? 'Ditambahkan ke favorit' : 'Dihapus dari favorit',
      );
    }
  }

  Future<void> openFavorites() async {
    final key = favoritesKey;
    final ids = await favorites();
    if (!mounted || key != favoritesKey) {
      return;
    }
    final rows = list('rows').where((r) => ids.contains(r['id'])).toList();
    await showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (c) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            const ListTile(
              title: Text('Favorit', style: title),
              subtitle: Text(
                'Ketuk transaksi biasa di riwayat untuk mengatur favorit.',
              ),
            ),
            for (final r in rows)
              ListTile(
                title: Text(r['name']),
                subtitle: Text(rp(r['amount'].abs())),
                onTap: () {
                  Navigator.pop(c);
                  rowOptions(r);
                },
              ),
          ],
        ),
      ),
    );
  }

  Future<void> readPayments() async {
    if (wallets.isEmpty) {
      await wallet();
      return;
    }
    if (!await verify(
      'Periksa notifikasi pembayaran aktif satu jam terakhir? Android memberi akses luas ke notifikasi. Catet hanya meninjau aplikasi yang didukung saat diminta. Hanya nama layanan dan nominal dipakai untuk draf. Cabut akses lewat pengaturan Android.',
    )) {
      return;
    }
    try {
      final drafts = await _device.invokeListMethod<dynamic>('readPayments');
      if (!mounted) {
        return;
      }
      if (drafts == null) {
        if (await verify(
          'Buka pengaturan akses notifikasi Android? Setelah mengaktifkan Catet, kembali dan pilih Notifikasi lagi.',
        )) {
          await _device.invokeMethod('paymentAccess');
        }
        return;
      }
      if (drafts.isEmpty) {
        setErrorMessage('Tidak ada pembayaran yang cocok. Coba Kilat.');
        return;
      }
      final chosen = await showModalBottomSheet<Map>(
        context: context,
        showDragHandle: true,
        builder: (c) => SafeArea(
          child: ListView(
            shrinkWrap: true,
            children: [
              const ListTile(
                title: Text('Periksa pembayaran'),
                subtitle: Text(
                  'Pastikan transaksi belum dicatat dan periksa dompet sumber.',
                ),
              ),
              for (final a in drafts)
                ListTile(
                  title: Text(a['name']),
                  trailing: Text(rp(int.parse(a['amount']))),
                  onTap: () => Navigator.pop(c, a),
                ),
            ],
          ),
        ),
      );
      if (!mounted || chosen == null) {
        return;
      }
      final amount = int.parse(chosen['amount']);
      if (list('rows')
              .any((r) => r['date'] == nowDate && r['amount'] == -amount) &&
          !await verify(
            'Ada pengeluaran bernominal sama hari ini. Lanjutkan jika ini transaksi berbeda.',
          )) {
        return;
      }
      if (!mounted) {
        return;
      }
      final wallet = wallets
          .where(
            (w) =>
                w['name'].toString().toLowerCase() ==
                chosen['name'].toString().toLowerCase(),
          )
          .firstOrNull;
      await createMoney('entry', {
        'amount': chosen['amount'],
        'name': 'Pembayaran ${chosen['name']}',
        'purpose': 'Belanja',
        if (wallet != null) 'wallet': wallet['id'],
      });
    } on PlatformException {
      setErrorMessage('Akses notifikasi belum tersedia');
    }
  }
}
