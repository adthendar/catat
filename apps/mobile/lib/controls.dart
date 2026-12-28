part of 'main.dart';

String digits(int n) => NumberFormat.decimalPattern('id_ID').format(n);

class RupiahFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    String only(String s) => s.replaceAll(RegExp('[^0-9]'), '');
    final raw = only(newValue.text);
    if (raw.length > 12) return oldValue;
    if (raw.isEmpty) return TextEditingValue.empty;
    final after = only(
      newValue.text.substring(
        newValue.selection.extentOffset.clamp(0, newValue.text.length),
      ),
    ).length;
    final formatted = digits(int.parse(raw));
    int cursor = formatted.length, remaining = after;
    while (cursor > 0 && remaining > 0) {
      if (formatted[--cursor] != '.') remaining--;
    }
    return TextEditingValue(
      text: formatted,
      selection: TextSelection.collapsed(offset: cursor),
    );
  }
}

class SwitchBar extends StatelessWidget {
  final Map<String, String> options;
  final String value;
  final ValueChanged<String> onSelect;
  const SwitchBar({
    super.key,
    required this.options,
    required this.value,
    required this.onSelect,
  });
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(4),
    decoration: BoxDecoration(
      color: const Color(0xffede7dc),
      border: Border.all(width: 2, color: ink),
      borderRadius: BorderRadius.circular(20),
    ),
    child: Row(
      children: [
        for (final e in options.entries)
          Expanded(
            child: Semantics(
              button: true,
              selected: value == e.key,
              child: InkWell(
                onTap: () => onSelect(e.key),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 160),
                  height: 44,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: value == e.key ? teal : Colors.transparent,
                    borderRadius: BorderRadius.circular(15),
                    border: Border.all(
                      color: value == e.key ? ink : Colors.transparent,
                      width: 1.5,
                    ),
                  ),
                  child: FittedBox(
                    child: Text(
                      e.value,
                      style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        color: ink,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
    ),
  );
}

const standardCategories = {
  'out': [
    'Makan',
    'Belanja',
    'Transportasi',
    'Sekolah',
    'Tagihan',
    'Pulsa',
    'Zakat',
    'Sedekah',
    'Pengajian',
    'Arisan',
    'Uang jajan',
    'Mudik',
    'Hajatan',
    'Kondangan',
    'E-toll',
    'Kurban',
    'Bon warung',
    'Kas RT',
    'Token listrik',
    'Kebutuhan anak',
    'Cicilan',
    'Ibadah',
    'Kesehatan',
    'Internet',
    'Asuransi',
    'Iuran RT',
    'PayLater',
    'Biaya admin',
    'Lainnya',
  ],
  'in': ['Gaji', 'THR', 'Cashback', 'Usaha', 'Freelance', 'Lainnya'],
};
Map<String, String> categories(Store store, String flow) {
  final names = <String>{...standardCategories[flow]!};
  final saved = store.state['categories'] as List? ?? [];
  for (final c in [
    ...saved,
    ...store.pending
        .map((r) => jsonDecode(r['body']))
        .where((c) => c['type'] == 'category'),
  ]) {
    if (c['flow'] == flow) names.add(c['name']);
  }
  return {for (final name in names) name: name};
}

Future<String?> newCategory(
  BuildContext context,
  String flow,
  Iterable<String> existing,
) async {
  String name = '';
  String? error;
  return showDialog<String>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, update) {
        void save() {
          final next = name.trim().replaceAll(RegExp(r'\s+'), ' ');
          if (next.isEmpty ||
              existing.any((s) => s.toLowerCase() == next.toLowerCase())) {
            update(
              () => error = next.isEmpty
                  ? 'Isi nama kategori'
                  : 'Nama sudah dipakai',
            );
            return;
          }
          Navigator.pop(ctx, next);
        }

        return AlertDialog(
          backgroundColor: Theme.of(context).colorScheme.surface,
          title: Text(
            flow == 'out' ? 'Kategori pengeluaran' : 'Kategori pemasukan',
            style: title,
          ),
          content: TextField(
            autofocus: true,
            maxLength: 70,
            onChanged: (s) => name = s,
            onSubmitted: (_) => save(),
            decoration: InputDecoration(
              labelText: 'Nama kategori',
              hintText: flow == 'out' ? 'Pengajian' : 'Honor mengajar',
              errorText: error,
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Batal'),
            ),
            FilledButton(onPressed: save, child: const Text('Simpan kategori')),
          ],
        );
      },
    ),
  );
}

Future<String?> chooseItem(
  BuildContext context,
  String label,
  Map<String, String> options,
  String selected,
  Widget Function(String) leading,
) {
  String query = '';
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    showDragHandle: true,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, update) {
        final results = options.entries
            .where((e) => e.value.toLowerCase().contains(query))
            .toList();
        return Padding(
          padding: EdgeInsets.fromLTRB(
            16,
            0,
            16,
            MediaQuery.viewInsetsOf(ctx).bottom + 10,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(label, style: title),
              const SizedBox(height: 14),
              TextField(
                decoration: InputDecoration(
                  hintText: 'Cari ${label.toLowerCase()}',
                  prefixIcon: const Icon(Icons.search),
                ),
                onChanged: (v) => update(() => query = v.toLowerCase().trim()),
              ),
              const SizedBox(height: 10),
              Flexible(
                child: ListView(
                  shrinkWrap: true,
                  children: [
                    if (results.isEmpty)
                      const ListTile(title: Text('Tidak ditemukan')),
                    for (final e in results)
                      ListTile(
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                        leading: leading(e.key),
                        title: Text(e.value),
                        selected: e.key == selected,
                        selectedColor: ink,
                        selectedTileColor: lilac,
                        trailing: e.key == selected
                            ? const Icon(Icons.check)
                            : null,
                        onTap: () => Navigator.pop(ctx, e.key),
                      ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    ),
  );
}

Widget pickField(String label, String value, Widget icon, VoidCallback tap) =>
    Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: InkWell(
        onTap: tap,
        child: InputDecorator(
          decoration: InputDecoration(
            labelText: label,
            suffixIcon: const Icon(Icons.expand_more),
          ),
          child: Row(
            children: [
              icon,
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  value,
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ),
        ),
      ),
    );

Widget walletHeader(Json w) => Row(
  children: [
    Brand(walletLogo(w)),
    const SizedBox(width: 10),
    Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(w['name'], style: title),
          Text(w['kind']),
        ],
      ),
    ),
  ],
);
