part of 'main.dart';

const shades = [
  [Color(0xff27b881), Color(0xff00865b)],
  [Color(0xfffc5858), Color(0xffc4143f)],
  [Color(0xff448fee), Color(0xff0850a0)],
  [Color(0xffff8549), Color(0xffe04914)],
  [Color(0xff8f72e7), Color(0xff6242b9)],
  [Color(0xff19bbc3), Color(0xff007885)],
];

const _finished = [Color(0xff45444c), Color(0xff1d1b20)];
final _planIcons = <RegExp, IconData>{
  RegExp(r'sekolah|kuliah|buku|seragam|\bspp\b'): Icons.school_outlined,
  RegExp('bpjs|kesehatan|obat|rumah sakit'): Icons.health_and_safety_outlined,
  RegExp('pln|listrik'): Icons.bolt_outlined,
  RegExp(r'paket data|pulsa|\bhp\b|handphone|ponsel'): Icons.smartphone,
  RegExp('internet|wifi|indihome'): Icons.wifi,
  RegExp(r'netflix|film|streaming|\btv\b'): Icons.tv,
  RegExp('laptop|komputer'): Icons.laptop,
  RegExp('liburan|mudik|wisata'): Icons.flight,
  RegExp('rumah|kos|kontrakan'): Icons.home_outlined,
};
IconData _planIcon(Json item) {
  final name = item['name'].toString().toLowerCase();
  for (final e in _planIcons.entries) {
    if (e.key.hasMatch(name)) return e.value;
  }
  return item['due'] == null
      ? Icons.savings_outlined
      : Icons.handshake_outlined;
}

bool _completed(Json item) =>
    item['target'] != null && item['used'] == item['target'];

class MoneyTile extends StatefulWidget {
  final int index;
  final Json item;
  final Widget child;
  final bool mask;
  final bool previousCompleted;
  final String? today;
  const MoneyTile(
    this.index,
    this.item,
    this.child, {
    super.key,
    this.mask = false,
    this.previousCompleted = false,
    this.today,
  });
  @override
  State<MoneyTile> createState() => _MoneyTileState();
}

class _MoneyTileState extends State<MoneyTile> {
  bool expanded = false;
  @override
  Widget build(BuildContext context) {
    final w = widget.item;
    final wallet = w.containsKey('balance');
    final colors = _completed(w)
        ? _finished
        : shades[widget.index % shades.length];
    final due = w['due'] == null
        ? null
        : DateTime.parse(w['due'])
              .difference(DateTime.parse(widget.today ?? iso(DateTime.now())))
              .inDays;
    final label = wallet
        ? 'Bebas ${rp(w['balance'] - w['reserved'])}'
        : w['target'] == w['used']
        ? 'Selesai'
        : due != null
        ? (due > 0
              ? '$due hari lagi'
              : due == 0
              ? 'Hari ini'
              : 'Jatuh tempo')
        : '${(100 * (w['held'] + w['used']) / w['target']).floor()}% terkumpul';
    final amount = wallet ? w['balance'] : w['held'];
    return Stack(
      clipBehavior: Clip.none,
      children: [
        if (widget.index > 0)
          Positioned(
            left: 0,
            right: 0,
            top: -4,
            height: 28,
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: widget.previousCompleted
                      ? _finished
                      : shades[(widget.index - 1) % shades.length],
                ),
              ),
            ),
          ),
        Container(
          decoration: BoxDecoration(
            gradient: LinearGradient(colors: colors),
            borderRadius: BorderRadius.circular(22),
            boxShadow: const [
              BoxShadow(
                blurRadius: 14,
                color: Color(0x20000000),
                offset: Offset(0, -3),
              ),
            ],
          ),
          child: Column(
            children: [
              Semantics(
                button: true,
                expanded: expanded,
                child: InkWell(
                  onTap: () => setState(() => expanded = !expanded),
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(13, 16, 13, 18),
                    child: DefaultTextStyle(
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                        fontSize: 15,
                        fontFamily: 'Jakarta',
                      ),
                      child: Row(
                        children: [
                          if (wallet)
                            SizedBox(width: 49, child: Brand(walletLogo(w)))
                          else
                            CircleAvatar(
                              radius: 20,
                              backgroundColor: Colors.white,
                              child: Icon(_planIcon(w), color: colors.last),
                            ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  w['name'],
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                ),
                                Text(
                                  w['kind'] ?? w['owner'] ?? 'Tabungan',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w500,
                                    fontSize: 12,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 6),
                          Flexible(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                FittedBox(
                                  child: Text(
                                    widget.mask ? '••••••' : rp(amount),
                                  ),
                                ),
                                const SizedBox(height: 3),
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 8,
                                    vertical: 3,
                                  ),
                                  decoration: BoxDecoration(
                                    color: Colors.black26,
                                    borderRadius: BorderRadius.circular(18),
                                  ),
                                  child: FittedBox(
                                    child: Text(
                                      widget.mask ? '••••' : label,
                                      style: const TextStyle(fontSize: 11),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              AnimatedSize(
                duration: MediaQuery.disableAnimationsOf(context)
                    ? Duration.zero
                    : const Duration(milliseconds: 220),
                alignment: Alignment.topCenter,
                curve: Curves.easeOut,
                child: expanded
                    ? Container(
                        width: double.infinity,
                        margin: const EdgeInsets.fromLTRB(7, 0, 7, 21),
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: Material(
                          type: MaterialType.transparency,
                          child: widget.child,
                        ),
                      )
                    : const SizedBox.shrink(),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

extension _NewHome on _DashboardState {
  Widget summaryCard(Json space, int balance, int free) {
    return Container(
      height: tab == 3 ? 150 : 202,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(27),
        border: Border.all(color: Theme.of(context).dividerColor),
        gradient: night(context)
            ? const LinearGradient(
                colors: [Color(0xff302947), Color(0xff244155)],
              )
            : const LinearGradient(
                colors: [
                  Color(0xfffffcf8),
                  Color(0xffebfaff),
                  Color(0xffc5eaff),
                ],
              ),
      ),
      child: Stack(
        children: [
          if (tab == 0)
            Positioned(
              right: -9,
              bottom: -14,
              child: AnimatedBuilder(
                animation: fx,
                builder: (c, w) => Transform.translate(
                  offset: Offset(0, -14 * math.sin(math.pi * fx.value)),
                  child: w,
                ),
                child: const CikoDancer(width: 116),
              ),
            ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 6, 8, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(space['family'] ? 'Saldo keluarga' : 'Saldo pribadi'),
                    IconButton(
                      tooltip: 'Tampilkan atau sembunyikan saldo',
                      onPressed: toggleMask,
                      icon: Icon(
                        mask
                            ? Icons.visibility_off_outlined
                            : Icons.visibility_outlined,
                        size: 20,
                      ),
                    ),
                  ],
                ),
                FittedBox(
                  child: Text(
                    mask ? '••••••' : rp(balance),
                    style: title.copyWith(
                      fontSize: 29,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
                const SizedBox(height: 6),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 9,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: night(context)
                        ? const Color(0xff473960)
                        : const Color(0xffffefd0),
                    borderRadius: BorderRadius.circular(30),
                  ),
                  child: Text(
                    mask ? 'Saldo disembunyikan' : 'Bebas ${rp(free)}',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                if (tab == 0) const Spacer(),
                if (tab == 0)
                  FractionallySizedBox(
                    widthFactor: .72,
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: Alignment.centerLeft,
                      child: Row(
                        children: [
                          TextButton.icon(
                            style: TextButton.styleFrom(
                              backgroundColor: Colors.white,
                              foregroundColor: ink,
                            ),
                            onPressed: () => switchTab(3),
                            icon: const Icon(Icons.wallet_outlined),
                            label: Text('Dompet (${wallets.length})'),
                          ),
                          const SizedBox(width: 6),
                          TextButton.icon(
                            style: TextButton.styleFrom(
                              backgroundColor: ink,
                              foregroundColor: Colors.white,
                            ),
                            onPressed: () => switchTab(4),
                            icon: const Icon(Icons.arrow_forward),
                            label: const Text('Insight'),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget quickLinks() => Padding(
    padding: const EdgeInsets.symmetric(vertical: 18),
    child: Row(
      children: [
        for (int i = 0; i < 4; i++)
          Expanded(
            child: InkWell(
              onTap: () =>
                  i == 0 ? entry(move: true) : switchTab([0, 6, 7, 5][i]),
              child: Column(
                children: [
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(17),
                      color: const [
                        Color(0xffdcf7eb),
                        Color(0xffeee6ff),
                        Color(0xffffeee1),
                        Color(0xffe0efff),
                      ][i],
                    ),
                    child: Icon(
                      [
                        Icons.send_rounded,
                        Icons.savings_rounded,
                        Icons.handshake_rounded,
                        Icons.people_rounded,
                      ][i],
                      color: const [
                        Color(0xff15855d),
                        Color(0xff7252c4),
                        Color(0xffd7642d),
                        Color(0xff357ac5),
                      ][i],
                    ),
                  ),
                  const SizedBox(height: 6),
                  FittedBox(
                    child: Text(
                      ['Transfer', 'Tabungan', 'Titip Bayar', 'Keluarga'][i],
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    ),
  );
  Widget streakCard(List<Json> rows) {
    final dates = rows.map((r) => r['date']).toSet();
    final now = DateUtils.dateOnly(DateTime.now());
    int count = 0;
    while (dates.contains(iso(now.subtract(Duration(days: count))))) {
      count++;
    }
    return Container(
      margin: const EdgeInsets.only(bottom: 18),
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        gradient: const LinearGradient(
          colors: [Color(0xfff77835), Color(0xffffa936)],
        ),
      ),
      child: Column(
        children: [
          Row(
            children: [
              const Icon(Icons.local_fire_department, color: Color(0xffffdf78)),
              Text(
                '$count hari mencatat',
                style: const TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.bold,
                  fontSize: 17,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              for (int i = 6; i >= 0; i--)
                Builder(
                  builder: (context) {
                    final d = now.subtract(Duration(days: i));
                    final known = dates.contains(iso(d));
                    return InkWell(
                      onTap: () => pickDay(d),
                      child: Column(
                        children: [
                          Text(
                            DateFormat.E('id_ID').format(d),
                            style: const TextStyle(
                              fontSize: 11,
                              color: Colors.white,
                            ),
                          ),
                          const SizedBox(height: 4),
                          CircleAvatar(
                            radius: 13,
                            backgroundColor: known
                                ? Colors.white
                                : Colors.white24,
                            child: known
                                ? const Icon(
                                    Icons.check,
                                    size: 16,
                                    color: Colors.orange,
                                  )
                                : Text(
                                    '${d.day}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Colors.white,
                                    ),
                                  ),
                          ),
                        ],
                      ),
                    );
                  },
                ),
            ],
          ),
        ],
      ),
    );
  }
}
