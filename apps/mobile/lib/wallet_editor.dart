part of 'main.dart';

const banks = {
  'bca': 'BCA',
  'bri-new': 'BRI',
  'mandiri': 'Mandiri',
  'bni': 'BNI',
  'bsi': 'BSI',
  'btn-new': 'BTN',
  'cimb-niaga': 'CIMB Niaga',
  'danamon': 'Danamon',
  'permata-bank-new': 'PermataBank',
  'bank-maybank-indonesia': 'Maybank',
};
const digital = {
  'gopay': 'GoPay',
  'dana': 'DANA',
  'ovo-new': 'OVO',
  'shopeepay': 'ShopeePay',
  'linkaja': 'LinkAja',
  'bca-flazz': 'Flazz',
  'bri-brizzi': 'BRIZZI',
  'bni-tapcash': 'TapCash',
  'mandiri-e-money': 'Mandiri e-money',
};
Map<String, String> presets(String kind) => kind == 'Bank'
    ? banks
    : kind == 'E-money'
    ? digital
    : const {};
String? walletLogo(Json w) {
  if (w.containsKey('logo')) return w['logo'];
  for (final e in presets(w['kind']).entries) {
    if (e.value.toLowerCase() == w['name'].toString().trim().toLowerCase()) {
      return e.key;
    }
  }
  return null;
}

class Brand extends StatelessWidget {
  final String? logo;
  const Brand(this.logo, {super.key});
  @override
  Widget build(BuildContext context) {
    final key = logo ?? '';
    const fallback = Icon(Icons.account_balance_wallet_outlined, color: ink);
    Widget view = fallback;
    if (banks.containsKey(key) || digital.containsKey(key)) {
      view = SvgPicture.asset('assets/logos/$key.svg', fit: BoxFit.contain);
    } else if (key.startsWith('data:image/')) {
      try {
        view = Image.memory(
          base64Decode(key.split(',').last),
          cacheWidth: 180,
          fit: BoxFit.contain,
          errorBuilder: (_, _, _) => fallback,
        );
      } on FormatException {
        view = fallback;
      }
    }
    return Container(
      width: 64,
      height: 38,
      padding: const EdgeInsets.all(5),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(9),
      ),
      child: view,
    );
  }
}

// Keep uploads below the same JSON budget as the web client.
Future<String> encodeLogo(Uint8List data) async {
  if (data.isEmpty || data.length > 2 * 1024 * 1024) {
    throw const FormatException('Ukuran logo maksimal 2 MB');
  }
  final buffer = await ui.ImmutableBuffer.fromUint8List(data);
  try {
    final desc = await ui.ImageDescriptor.encoded(buffer);
    try {
      if (desc.width * desc.height > 32000000) {
        throw const FormatException('Resolusi gambar terlalu besar');
      }
      for (final bounds in [240, 160, 96]) {
        final scale = math.min(
          1.0,
          math.min(bounds / desc.width, bounds * .54 / desc.height),
        );
        final codec = await desc.instantiateCodec(
          targetWidth: math.max(1, (desc.width * scale).round()),
          targetHeight: math.max(1, (desc.height * scale).round()),
        );
        try {
          final frame = await codec.getNextFrame();
          try {
            final bytes = await frame.image.toByteData(
              format: ui.ImageByteFormat.png,
            );
            if (bytes != null && bytes.lengthInBytes <= 35970) {
              return 'data:image/png;base64,${base64Encode(bytes.buffer.asUint8List(bytes.offsetInBytes, bytes.lengthInBytes))}';
            }
          } finally {
            frame.image.dispose();
          }
        } finally {
          codec.dispose();
        }
      }
      throw const FormatException('Pilih gambar yang lebih kecil');
    } finally {
      desc.dispose();
    }
  } finally {
    buffer.dispose();
  }
}

class WalletEditor extends StatefulWidget {
  final Json? wallet;
  const WalletEditor({super.key, this.wallet});
  @override
  State<WalletEditor> createState() => _WalletEditorState();
}

class _WalletEditorState extends State<WalletEditor> {
  late String kind = widget.wallet?['kind'] ?? 'Bank';
  late String? logo = widget.wallet == null ? null : walletLogo(widget.wallet!);
  late final name = TextEditingController(text: widget.wallet?['name'] ?? '');
  late final amount = TextEditingController(
    text: digits(widget.wallet?['opening'] ?? 0),
  );
  String? error;
  bool loading = false;
  @override
  void dispose() {
    name.dispose();
    amount.dispose();
    super.dispose();
  }

  Future<void> upload() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      const files = XTypeGroup(
        label: 'Logo',
        mimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
        extensions: ['png', 'jpg', 'jpeg', 'webp'],
      );
      final file = await openFile(acceptedTypeGroups: [files]);
      if (file == null) return;
      if (await file.length() > 2097152) {
        throw const FormatException('Ukuran logo maksimal 2 MB');
      }
      final result = await encodeLogo(await file.readAsBytes());
      if (mounted) setState(() => logo = result);
    } on FormatException catch (e) {
      if (mounted) setState(() => error = e.message);
    } catch (_) {
      if (mounted) {
        setState(
          () => error = 'Gambar tidak bisa dibaca. Pilih PNG, JPG atau WebP.',
        );
      }
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  void save() {
    final opening = int.tryParse(amount.text.replaceAll('.', ''));
    if (name.text.trim().isEmpty || opening == null) {
      setState(() => error = 'Isi nama dan saldo awal.');
      return;
    }
    Navigator.pop(context, <String, dynamic>{
      'name': name.text.trim(),
      'kind': kind,
      'logo': logo,
      'opening': opening,
    });
  }

  @override
  Widget build(BuildContext context) {
    final options = presets(kind);
    final locked = widget.wallet?['linked'] == true;
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(
        18,
        8,
        18,
        24 + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            widget.wallet == null ? 'Tambah dompet' : 'Edit dompet',
            style: title,
          ),
          const SizedBox(height: 14),
          SwitchBar(
            options: const {
              'Bank': 'Bank',
              'E-money': 'E-money',
              'Tunai': 'Tunai',
            },
            value: kind,
            onSelect: (v) {
              if (loading || v == kind) return;
              setState(() {
                if (options.containsValue(name.text)) name.clear();
                kind = v;
                logo = null;
                error = null;
              });
            },
          ),
          if (options.isNotEmpty) ...[
            const SizedBox(height: 14),
            Text(
              kind == 'Bank' ? 'Pilih bank' : 'Pilih e-money',
              style: const TextStyle(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            LayoutBuilder(
              builder: (ctx, c) => GridView.count(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                padding: EdgeInsets.zero,
                crossAxisCount: c.maxWidth >= 410
                    ? 5
                    : c.maxWidth >= 290
                    ? 4
                    : 3,
                crossAxisSpacing: 6,
                mainAxisSpacing: 6,
                mainAxisExtent: 72,
                children: [
                  for (final e in options.entries)
                    Semantics(
                      selected: logo == e.key,
                      button: true,
                      child: InkWell(
                        onTap: loading
                            ? null
                            : () => setState(() {
                                if (name.text.trim().isEmpty ||
                                    options.containsValue(name.text)) {
                                  name.text = e.value;
                                }
                                logo = e.key;
                                error = null;
                              }),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 150),
                          padding: const EdgeInsets.symmetric(horizontal: 3),
                          decoration: BoxDecoration(
                            color: logo == e.key
                                ? Theme.of(context)
                                      .colorScheme
                                      .secondaryContainer
                                : Theme.of(context).colorScheme.surface,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(
                              color: logo == e.key
                                  ? Theme.of(context).colorScheme.primary
                                  : Theme.of(context)
                                        .colorScheme
                                        .outlineVariant,
                              width: logo == e.key ? 2 : 1,
                            ),
                          ),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Brand(e.key),
                              const SizedBox(height: 2),
                              FittedBox(
                                child: Text(
                                  e.value,
                                  style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 12),
          Row(
            children: [
              if (logo != null) Brand(logo),
              Expanded(
                child: TextButton.icon(
                  onPressed: loading ? null : upload,
                  icon: const Icon(Icons.add_photo_alternate_outlined),
                  label: Text(loading ? 'Memuat…' : 'Unggah logo sendiri'),
                ),
              ),
              if (logo != null)
                IconButton(
                  tooltip: 'Hapus logo',
                  onPressed: loading ? null : () => setState(() => logo = null),
                  icon: const Icon(Icons.close),
                ),
            ],
          ),
          const Text(
            'PNG, JPG, WebP · maks. 2 MB',
            style: TextStyle(fontSize: 12),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: name,
            maxLength: 70,
            decoration: const InputDecoration(
              labelText: 'Nama dompet',
              counterText: '',
              prefixIcon: Icon(Icons.wallet_outlined),
            ),
          ),
          const SizedBox(height: 14),
          TextField(
            controller: amount,
            readOnly: locked,
            keyboardType: TextInputType.number,
            inputFormatters: [RupiahFormatter()],
            decoration: InputDecoration(
              labelText: 'Saldo awal',
              prefixText: 'Rp ',
              helperText: locked
                  ? 'Saldo awal terkunci karena sudah ada aktivitas.'
                  : null,
              fillColor: Theme.of(context).colorScheme.surfaceContainer,
            ),
          ),
          if (error != null) _Alert(error!),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: loading ? null : save,
            child: const Text('Simpan'),
          ),
          TextButton(
            onPressed: () async {
              final license = await rootBundle.loadString(
                'assets/logos/LICENSE-ASSETS',
              );
              if (!context.mounted) return;
              showDialog<void>(
                context: context,
                builder: (ctx) => AlertDialog(
                  title: const Text('Lisensi logo'),
                  content: SingleChildScrollView(
                    child: SelectableText(
                      'https://github.com/hafidznoor/idn-finlogos\nPenambahan namespace SVG untuk kompatibilitas.\n\n$license',
                    ),
                  ),
                  actions: [
                    TextButton(
                      onPressed: () => Navigator.pop(ctx),
                      child: const Text('Tutup'),
                    ),
                  ],
                ),
              );
            },
            child: const Text(
              'Logo · Hafidz Noor Fauzi · CC BY-NC 4.0',
              style: TextStyle(fontSize: 11),
            ),
          ),
        ],
      ),
    );
  }
}
