part of 'main.dart';

const _pages = [
  'Riwayat transaksi',
  'Anggaran',
  'Tagihan',
  'Utang & piutang',
  'Rencana uang',
];
const _period = {'day': 'Harian', 'week': 'Mingguan', 'month': 'Bulanan'};

extension _Planning on _DashboardState {
  String get nowDate => iso(DateTime.now());
  Future<bool> verify(String title) async =>
      await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text(title),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Kembali'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Lanjut'),
            ),
          ],
        ),
      ) ??
      false;
  Future<void> rowOptions(Json row) async {
    final ref = row['id'].toString().replaceFirst(RegExp(r'-(fee|split)$'), '');
    final a = store.state['actions']?[ref];
    if (a == null) return;
    final Json c = a['c'];
    final mode = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(title: Text(row['name']), subtitle: Text(row['date'])),
            if (c['type'] == 'entry' && c['split'] == null)
              ListTile(
                title: const Text('Catat lagi hari ini'),
                onTap: () => Navigator.pop(ctx, 'again'),
              ),
            if (c['type'] == 'entry' && c['split'] == null)
              ListTile(
                title: const Text('Tambah atau hapus favorit'),
                onTap: () => Navigator.pop(ctx, 'favorite'),
              ),
            if (['entry', 'transfer', 'send'].contains(c['type']))
              ListTile(
                title: const Text('Koreksi'),
                onTap: () => Navigator.pop(ctx, 'edit'),
              ),
            ListTile(
              title: const Text('Batalkan transaksi'),
              onTap: () => Navigator.pop(ctx, 'void'),
            ),
          ],
        ),
      ),
    );
    if (!mounted || mode == null) return;
    if (mode == "favorite") {
      await favorite(ref);
      return;
    }
    final rev = {'type': 'revise', 'ref': ref, 'version': a['version']};
    if (mode == 'void') {
      if (await verify('Batalkan transaksi dan biaya terkait?')) {
        await submit(rev);
      }
      return;
    }
    if (wallets.isEmpty) return;
    final fields = {
      'amount': 'Nominal',
      'wallet': 'Dompet',
      'date': 'Tanggal',
      if (c['type'] == 'entry') 'name': 'Keterangan',
      if (c['type'] != 'transfer') 'purpose': 'Kategori',
      if (c['type'] == 'send') 'recipient': 'Penerima',
      if (c['fee'] != null) 'fee': 'Biaya admin',
    };
    final edited = await sheet(
      'Periksa transaksi',
      fields,
      choices: {'wallet': names},
      defaults: {
        for (final k in fields.keys) k: '${c[k] ?? ""}',
        'purpose': c['category'] ?? 'Kirim uang',
        'date': mode == 'again' ? nowDate : c['date'],
        'wallet': names.containsKey(c['wallet'])
            ? c['wallet']
            : names.keys.first,
      },
    );
    if (edited == null) return;
    if (edited.containsKey('purpose')) {
      edited['category'] = edited.remove('purpose');
    }
    await submit(
      mode == 'again' ? {...c, ...edited} : {...rev, 'changes': edited},
    );
  }

  Future<void> createMoney(String type, [Json? item]) async {
    if (wallets.isEmpty &&
        !['settings', 'budget', 'simulation'].contains(type)) {
      await wallet();
      return;
    }
    final f = store.state['forecast'];
    final fields = <String, Map<String, String>>{
      'budget': {
        'purpose': 'Kategori',
        'amount': 'Batas belanja',
        'interval': 'Periode',
        'roll': 'Sisa anggaran',
      },
      'schedule': {
        'name': 'Nama jadwal',
        'amount': 'Nominal',
        'wallet': 'Dompet',
        'flow': 'Jenis',
        'purpose': 'Kategori',
        'due': 'Tanggal pertama',
        'repeat': 'Perulangan',
      },
      'settings': {
        'payday': 'Tanggal gajian (1–31)',
        'floor': 'Saldo minimum tambahan',
      },
      'simulation': {'amount': 'Harga barang'},
      'adjust': {'wallet': 'Dompet', 'actual': 'Saldo aktual termasuk titipan'},
      'debt': {
        'kind': 'Jenis',
        'owner': 'Pihak lain',
        'name': 'Keterangan',
        'amount': 'Nominal',
        'wallet': 'Dompet',
        'date': 'Tanggal',
        'due': 'Jatuh tempo',
      },
      'settle': {'amount': 'Nominal', 'date': 'Tanggal'},
      'repay': {'amount': 'Nominal', 'wallet': 'Dompet', 'date': 'Tanggal'},
      'entry': {
        'amount': 'Nominal',
        'flow': 'Jenis',
        'name': 'Catatan',
        'wallet': 'Dompet',
        'purpose': 'Kategori',
      },
    }[type]!;
    final initial = <String, String>{
      if (fields.containsKey('date')) 'date': nowDate,
      if (fields.containsKey('due')) 'due': nowDate,
      if (type == 'settings') ...{
        'payday': '${store.state['settings']['payday']}',
        'floor': '${f['floor']}',
      },
      if (type == 'schedule') ...{
        'purpose': 'Tagihan',
        if (item != null) ...item.cast<String, String>(),
      },
      if (type == 'settle') 'amount': '${item!['amount'] - item['paid']}',
      if (type == 'repay') 'amount': '${item!['left']}',
      if (type == 'entry') ...{
        'purpose': 'Makan',
        if (item != null) ...item.cast<String, String>(),
      },
    };
    final values = await sheet(
      {
            'adjust': 'Cocokkan saldo',
            'budget': 'Anggaran',
            'schedule': 'Jadwalkan',
            'debt': 'Tambah catatan',
            'simulation': 'Coba beli',
            'settings': 'Atur gajian',
            'entry': 'Catet kilat',
          }[type] ??
          'Konfirmasi pembayaran',
      fields,
      defaults: initial,
      choices: {
        'wallet': names,
        'flow': {'out': 'Pengeluaran', 'in': 'Pemasukan'},
        'interval': _period,
        'repeat': {'once': 'Sekali', ..._period, 'year': 'Tahunan'},
        'roll': {'no': 'Mulai ulang', 'yes': 'Teruskan sisa bersih'},
        'kind': {
          for (final v in ['Utang', 'Piutang', 'Talangan', 'Patungan']) v: v,
        },
      },
    );
    if (values == null || !mounted) return;
    if (type == 'simulation') {
      final n = f['safe'] - values['amount'];
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text(n < 0 ? 'Kurang ${rp(-n)}' : 'Sisa ${rp(n)}'),
          content: Text(
            n < 0
                ? 'Dana rencana akan terpakai.'
                : 'Jatah harian menjadi ${rp(n ~/ f['remaining'])}',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Tutup'),
            ),
          ],
        ),
      );
      return;
    }
    if (type == 'settings' && values['payday'] > 31) {
      setErrorMessage('Tanggal gajian maksimal 31');
      return;
    }
    if (values.containsKey('purpose')) {
      values['category'] = values.remove('purpose');
    }
    if (type == 'budget') values['roll'] = values['roll'] == 'yes';
    if (type == 'adjust') {
      final old = wallets.firstWhere(
        (w) => w['id'] == values['wallet'],
      )['balance'];
      if (old == values['actual']) {
        setErrorMessage('Saldo sudah sesuai');
        return;
      }
      if (!await verify(
        'Ubah saldo dari ${rp(old)} menjadi ${rp(values['actual'])}?',
      )) {
        return;
      }
      values['expected'] = old;
      values['date'] = nowDate;
    }
    await submit({
      'type': type,
      ...values,
      if (item != null && type != 'entry' && type != 'schedule')
        'ref': item['id'],
      if (type == 'settle') 'due': item!['due'],
      if (type == 'entry') 'date': nowDate,
    });
  }

  Widget dailyCard() {
    final f = store.state['forecast'];
    final due = list('schedules').where((a) => a['closed'] == false).toList()
      ..sort((a, b) => a['due'].compareTo(b['due']));
    return box(
      const Color(0xfff6f2ff),
      Column(
        children: [
          ListTile(
            contentPadding: EdgeInsets.zero,
            onTap: () => switchTab(12),
            title: Text(
              f['safe'] < 0
                  ? 'Kurang ${rp(-f['safe'])}'
                  : 'Aman hari ini ${rp(f['daily'])}',
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            subtitle: Text(
              "${f['remaining']} hari menuju gajian · ${f['until']}",
            ),
            trailing: const Icon(Icons.chevron_right),
          ),
          if (due.isNotEmpty)
            TextButton(
              onPressed: () => switchTab(10),
              child: Text("${due.first['name']} · ${due.first['due']}"),
            ),

          LayoutBuilder(
            builder: (context, constraints) {
              final actions = <(String, IconData, VoidCallback, Color)>[
                ('Kilat', Icons.bolt_rounded, quickNote, yellow),
                ('Riwayat', Icons.history_rounded, () => switchTab(8), lilac),
                (
                  'Budget',
                  Icons.pie_chart_outline_rounded,
                  () => switchTab(9),
                  teal,
                ),
                (
                  'Tagihan',
                  Icons.receipt_long_outlined,
                  () => switchTab(10),
                  coral,
                ),
                ('Utang', Icons.handshake_outlined, () => switchTab(11), green),
                ('Dikte', Icons.mic_none, () => capture('speech'), lilac),
                (
                  'Struk',
                  Icons.document_scanner_outlined,
                  () => capture('scan'),
                  teal,
                ),
                (
                  'Notifikasi',
                  Icons.notifications_none_rounded,
                  readPayments,
                  yellow,
                ),
                ('Favorit', Icons.star_outline_rounded, openFavorites, coral),
              ];
              final columns =
                  (constraints.maxWidth /
                          (88 *
                              MediaQuery.textScalerOf(context).scale(12) /
                              12))
                      .floor()
                      .clamp(1, 3);
              final scheme = Theme.of(context).colorScheme;
              return Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final (label, icon, action, tint) in actions)
                    SizedBox(
                      width:
                          (constraints.maxWidth - 8 * (columns - 1)) / columns,
                      child: FilledButton(
                        onPressed: action,
                        style: FilledButton.styleFrom(
                          backgroundColor: Color.alphaBlend(
                            tint.withValues(alpha: night(context) ? 0.16 : .09),
                            scheme.surface,
                          ),
                          foregroundColor: scheme.onSurface,
                          side: BorderSide(
                            color: tint.withValues(
                              alpha: night(context) ? 0.48 : .7,
                            ),
                          ),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 2,
                            vertical: 10,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(16),
                          ),
                        ),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              icon,
                              size: 22,
                              color: night(context)
                                  ? tint
                                  : Color.lerp(tint, ink, .65),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              label,
                              textAlign: TextAlign.center,
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 12,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              );
            },
          ),
        ],
      ),
    );
  }

  Widget plannerTab() {
    final f = store.state['forecast'];
    if (f == null) return const Text('Sinkronkan untuk memuat rencana.');
    final due = list('schedules')
      ..sort(
        (a, b) => a['closed'] == b['closed']
            ? a['due'].compareTo(b['due'])
            : a['closed']
            ? 1
            : -1,
      );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (tab == 8) ...[
          TextFormField(
            initialValue: searchTerm,
            decoration: const InputDecoration(
              labelText: 'Cari nama, nominal, kategori, tanggal',
            ),
            onChanged: filterHistory,
          ),
          for (final r in list('rows').where(
            (r) => [
              r['name'],
              r['by'],
              r['category'],
              r['date'],
              r['delta'] ?? r['amount'],
            ].join(' ').toLowerCase().contains(searchTerm.toLowerCase()),
          ))
            record(r),
        ],
        if (tab == 9) ...[
          button('Atur anggaran', () => createMoney('budget')),
          for (final b in f['budgets'])
            ListTile(
              title: Text(b['category']),
              subtitle: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    "${rp(b['spent'])} dari ${rp(b['limit'])} · ${_period[b['interval']]}",
                  ),
                  LinearProgressIndicator(
                    value: math.min<double>(1, b['spent'] / b['limit']),
                    color: b['spent'] >= b['limit'] * .9
                        ? Colors.deepOrange
                        : Colors.green,
                  ),
                ],
              ),
            ),
        ],
        if (tab == 10) ...[
          Wrap(
            children: [
              for (final label in [
                'Arisan',
                'THR',
                'Zakat',
                'Kondangan',
                'PayLater',
              ])
                TextButton(
                  onPressed: () => createMoney('schedule', {
                    'name': label,
                    'flow': label == 'THR' ? 'in' : 'out',
                    'purpose': label,
                    'repeat': label == 'THR'
                        ? 'year'
                        : label == 'Kondangan'
                        ? 'once'
                        : 'month',
                  }),
                  child: Text(label),
                ),
            ],
          ),
          button('Jadwalkan transaksi', () => createMoney('schedule')),
          const Text(
            'Konfirmasi tiap pembayaran atau penerimaan untuk mengubah saldo.',
          ),
          for (final a in due)
            ExpansionTile(
              title: Text(a['name']),
              subtitle: Text(
                "${a['closed'] ? 'Selesai' : a['due']} · ${a['flow'] == 'out' ? 'Keluar' : 'Masuk'} · ${rp(a['amount'] - a['paid'])}",
              ),
              children: [
                if (!a['closed']) ...[
                  button('Konfirmasi', () => createMoney('settle', a)),
                  TextButton(
                    onPressed: () async {
                      if (await verify('Hentikan jadwal?')) {
                        await submit({'type': 'stop', 'ref': a['id']});
                      }
                    },
                    child: const Text('Hentikan jadwal'),
                  ),
                ],
                ...list('rows').where((r) => r['plan'] == a['id']).map(record),
              ],
            ),
        ],
        if (tab == 11) ...[
          button('Tambah catatan', () => createMoney('debt')),
          const Text(
            'Untuk patungan, isi bagian orang lain yang kamu talangi. Catat bagianmu sebagai pengeluaran.',
          ),
          for (final d in list('debts'))
            ListTile(
              title: Text("${d['owner']} · ${d['kind']}"),
              subtitle: Text("${d['name']} · ${d['due']}"),
              trailing: Text(d['left'] == 0 ? 'Lunas' : rp(d['left'])),
              onTap: d['left'] == 0 ? null : () => createMoney('repay', d),
            ),
        ],
        if (tab == 12) ...[
          Text("Sebelum ${f['until']}"),
          for (final k in {
            'free': 'Saldo bebas',
            'floor': 'Saldo minimum',
            'bills': 'Tagihan',
            'loans': 'Utang jatuh tempo',
            'safe': 'Sisa rencana',
            'daily': 'Aman hari ini',
          }.entries)
            ListTile(title: Text(k.value), trailing: Text(rp(f[k.key]))),
          button('Simulasi pembelian', () => createMoney('simulation')),
          button('Atur gajian', () => createMoney('settings')),
          button('Cocokkan saldo', () => createMoney('adjust')),
        ],
      ],
    );
  }
}

extension _Report on _DashboardState {
  Widget flowReport() => FlowPanel(key: ValueKey(store.sid), data: store.state);
}
