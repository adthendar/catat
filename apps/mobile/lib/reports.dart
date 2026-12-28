part of 'main.dart';

String signedMoney(int n) => (n < 0 ? '−' : '') + rp(n.abs());

class AmountBox extends StatelessWidget {
  final String label;
  final int amount;
  final Color color;
  const AmountBox(this.label, this.amount, this.color, {super.key});
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(
      color: color.withValues(alpha: .18),
      borderRadius: BorderRadius.circular(18),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label),
        FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(
            signedMoney(amount),
            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
          ),
        ),
      ],
    ),
  );
}

Json walletActivity(Json r, String? wallet) {
  if (wallet == null || r['to'] == null) {
    return r;
  }
  final incoming = r['to'] == wallet;
  final value = incoming ? r['delta'] : -r['delta'] + r['amount'];
  return {
    ...r,
    'amount': value,
    'delta': value,
    'category': incoming ? 'Transfer masuk' : 'Transfer keluar',
  };
}

extension _WalletActivity on _DashboardState {
  Widget activity(Iterable<Json> source, {String? wallet}) {
    final items = source.toList()
      ..sort((a, b) => b['date'].compareTo(a['date']));
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Material(
        color: Theme.of(context).colorScheme.surfaceContainer,
        borderRadius: BorderRadius.circular(20),
        clipBehavior: Clip.antiAlias,
        child: ListTile(
          leading: CircleAvatar(
            backgroundColor: Theme.of(context).colorScheme.secondaryContainer,
            child: const Icon(Icons.history_rounded),
          ),
          title: const Text('Riwayat'),
          subtitle: Text('${items.length} catatan'),
          trailing: const Icon(Icons.chevron_right_rounded),
          onTap: () => showModalBottomSheet<void>(
            context: context,
            showDragHandle: true,
            isScrollControlled: true,
            useSafeArea: true,
            builder: (ctx) => SafeArea(
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  maxHeight: MediaQuery.sizeOf(ctx).height * .76,
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    ListTile(
                      title: const Text('Riwayat', style: title),
                      trailing: IconButton(
                        tooltip: 'Tutup',
                        onPressed: () => Navigator.pop(ctx),
                        icon: const Icon(Icons.close),
                      ),
                    ),
                    if (items.isEmpty)
                      const Padding(
                        padding: EdgeInsets.all(24),
                        child: Text('Belum ada transaksi.'),
                      ),
                    Flexible(
                      child: ListView.builder(
                        shrinkWrap: true,
                        padding: const EdgeInsets.symmetric(horizontal: 20),
                        itemCount: items.length,
                        itemBuilder: (ctx, i) {
                          final row = items[i];
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (i == 0 || items[i - 1]['date'] != row['date'])
                                Padding(
                                  padding: const EdgeInsets.only(top: 14),
                                  child: Text(
                                    DateFormat.yMMMMd('id_ID')
                                        .format(DateTime.parse(row['date'])),
                                    style: Theme.of(ctx).textTheme.labelLarge,
                                  ),
                                ),
                              record(walletActivity(row, wallet)),
                              if (!mask &&
                                  row['to'] != null &&
                                  wallet == row['wallet'] &&
                                  row['amount'] < 0)
                                Text('Termasuk admin ${rp(-row['amount'])}'),
                            ],
                          );
                        },
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class FlowPanel extends StatefulWidget {
  final Json data;
  const FlowPanel({super.key, required this.data});
  @override
  State<FlowPanel> createState() => _FlowPanelState();
}

class _FlowPanelState extends State<FlowPanel> {
  String? chosen;
  @override
  Widget build(BuildContext context) {
    final data = widget.data,
        f = data['forecast'],
        flow = (f['flow'] as List).cast<Json>();
    if (flow.isEmpty) {
      return const SizedBox.shrink();
    }
    final active = flow.firstWhere(
      (a) => a['month'] == chosen,
      orElse: () => flow.last,
    );
    final max = flow.fold<int>(
      1,
      (m, a) => math.max<int>(m, math.max<int>(a['income'], a['expense'])),
    );
    String name(Json a, String pattern) =>
        DateFormat(pattern, 'id_ID').format(DateTime.parse("${a['month']}-01"));
    int sum(String key, int Function(Json) amount) =>
        ((data[key] as List?) ?? []).cast<Json>().fold<int>(
          0,
          (n, a) => n + amount(a),
        );
    Widget metric(IconData icon, String label, int amount) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 9),
      child: Row(
        children: [
          Icon(icon, size: 18),
          const SizedBox(width: 10),
          Expanded(child: Text(label)),
          Flexible(
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                signedMoney(amount),
                style: const TextStyle(fontWeight: FontWeight.bold),
              ),
            ),
          ),
        ],
      ),
    );
    final scheme = Theme.of(context).colorScheme;
    Widget panel(List<Widget> children) => Card.filled(
      margin: const EdgeInsets.only(top: 14),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: children,
        ),
      ),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        panel([
          const Text('Arus kas 6 bulan', style: title),
          Text(name(active, 'MMMM yyyy')),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: AmountBox('Masuk', active['income'], Colors.teal),
              ),
              const SizedBox(width: 8),
              Expanded(child: AmountBox('Keluar', active['expense'], coral)),
            ],
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              for (final a in flow)
                Expanded(
                  child: Semantics(
                    selected: active == a,
                    button: true,
                    label: name(a, 'MMMM yyyy'),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(14),
                      onTap: () => setState(() => chosen = a['month']),
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 170),
                        padding: const EdgeInsets.symmetric(vertical: 10),
                        decoration: BoxDecoration(
                          color: active == a
                              ? scheme.secondaryContainer
                              : Colors.transparent,
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: Column(
                          children: [
                            SizedBox(
                              height: 96,
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                crossAxisAlignment: CrossAxisAlignment.end,
                                children: [
                                  for (final k in ['income', 'expense'])
                                    Container(
                                      margin: const EdgeInsets.symmetric(
                                        horizontal: 1,
                                      ),
                                      width: 8,
                                      height: math.max(3.0, 96.0 * a[k] / max),
                                      decoration: BoxDecoration(
                                        color: a[k] == 0
                                            ? scheme.outlineVariant
                                            : k == 'income'
                                            ? const Color(0xff15b785)
                                            : const Color(0xffff843d),
                                        borderRadius: BorderRadius.circular(6),
                                      ),
                                    ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 8),
                            FittedBox(
                              child: Text(
                                name(a, 'MMM'),
                                style: const TextStyle(fontSize: 12),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ]),
        panel([
          const Text('Bulan berjalan', style: title),
          metric(Icons.today, 'Rata-rata per hari', f['average']),
          metric(Icons.trending_up, 'Proyeksi pengeluaran', f['projected']),
          metric(Icons.receipt_long_outlined, 'Biaya admin', f['admin']),
          const Text(
            'Proyeksi mengikuti rata-rata pengeluaran harian bulan ini.',
          ),
        ]),
        Card.filled(
          margin: const EdgeInsets.symmetric(vertical: 14),
          clipBehavior: Clip.antiAlias,
          child: ExpansionTile(
            shape: const Border(),
            leading: CircleAvatar(
              backgroundColor: scheme.secondaryContainer,
              child: const Icon(Icons.balance),
            ),
            title: const Text('Aset bersih tercatat'),
            subtitle: Text(
              signedMoney(f['net']),
              style: const TextStyle(fontWeight: FontWeight.bold),
            ),
            childrenPadding: const EdgeInsets.fromLTRB(18, 0, 18, 16),
            children: [
              metric(
                Icons.wallet_outlined,
                'Saldo seluruh dompet',
                sum('wallets', (a) => a['balance']),
              ),
              metric(
                Icons.handshake_outlined,
                'Piutang, talangan & patungan',
                sum('debts', (a) => a['kind'] == 'Utang' ? 0 : a['left']),
              ),
              metric(
                Icons.receipt_outlined,
                'Sisa utang',
                -sum('debts', (a) => a['kind'] == 'Utang' ? a['left'] : 0),
              ),
              metric(
                Icons.account_balance_outlined,
                'Titipan di dompet',
                -sum('plans', (a) => a['storage'] == null ? 0 : a['held']),
              ),
              const Text(
                'Tabungan sudah termasuk dalam saldo dompet. Titipan di luar dompet tidak dihitung.',
              ),
            ],
          ),
        ),
      ],
    );
  }
}
