import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:intl/intl.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'dart:ui' as ui;

import 'package:file_selector/file_selector.dart';

import 'store.dart';
part 'wallet_editor.dart';
part 'controls.dart';
part 'insight.dart';
part 'cards.dart';
part 'planner.dart';
part 'device.dart';
part 'calendar.dart';
part 'studio.dart';
part 'reports.dart';

Future<void> main() async {
  await initializeDateFormatting('id_ID');
  try {
    final saved = await const FlutterSecureStorage().read(key: 'catet-style');
    if (saved != null) {
      styleChoice.value = int.parse(saved).clamp(0, 8);
    }
  } catch (_) {}
  runApp(const Catet());
}

const ink = Color(0xff282432),
    paper = Color(0xffffffff),
    yellow = Color(0xffffc94a),
    lilac = Color(0xffbaabff),
    green = Color(0xffcaf27e),
    teal = Color(0xff53ded1),
    coral = Color(0xffff9476);
String rp(int n) => 'Rp${NumberFormat.decimalPattern('id_ID').format(n)}';
String iso(DateTime d) => d.toIso8601String().substring(0, 10);
const title = TextStyle(
  fontWeight: FontWeight.w900,
  fontSize: 22,
  letterSpacing: -.8,
);
Widget box(Color color, Widget child) => Builder(
  builder: (context) => Container(
    width: double.infinity,
    margin: const EdgeInsets.only(bottom: 16, right: 4),
    padding: const EdgeInsets.all(15),
    decoration: BoxDecoration(
      color: night(context)
          ? Color.alphaBlend(
              color.withValues(alpha: .11),
              const Color(0xff242132),
            )
          : color,
      borderRadius: BorderRadius.circular(23),
      border: Border.all(color: Colors.black12),
      boxShadow: const [
        BoxShadow(color: Colors.black12, blurRadius: 14, offset: Offset(0, 3)),
      ],
    ),
    child: Material(type: MaterialType.transparency, child: child),
  ),
);

class Catet extends StatelessWidget {
  const Catet({super.key});
  @override
  Widget build(BuildContext context) => ValueListenableBuilder<int>(
    valueListenable: styleChoice,
    builder: (context, choice, _) => MaterialApp(
      themeMode: ThemeMode.values[choice ~/ 3],
      darkTheme: nightTheme(choice % 3),
      builder: (context, child) => _PrivacyGate(child: child!),
      debugShowCheckedModeBanner: false,
      title: 'Catet!',
      locale: const Locale('id', 'ID'),
      supportedLocales: const [Locale('id', 'ID')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      theme: ThemeData(
        fontFamily: 'Jakarta',
        navigationBarTheme: const NavigationBarThemeData(
          backgroundColor: Colors.white,
          indicatorColor: Color(0xffffe6a8),
          height: 72,
        ),
        scaffoldBackgroundColor: paper,
        colorScheme: ColorScheme.fromSeed(seedColor: lilac, surface: paper),
        bottomSheetTheme: const BottomSheetThemeData(backgroundColor: paper),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: Colors.white,
          floatingLabelStyle: const TextStyle(
            fontWeight: FontWeight.w800,
            color: ink,
          ),
          enabledBorder: OutlineInputBorder(
            borderSide: const BorderSide(width: 1.6, color: Colors.black12),
            borderRadius: BorderRadius.circular(16),
          ),
          focusedBorder: OutlineInputBorder(
            borderSide: const BorderSide(width: 2.4, color: Color(0xff7554c3)),
            borderRadius: BorderRadius.circular(16),
          ),
        ),
        filledButtonTheme: FilledButtonThemeData(
          style: FilledButton.styleFrom(
            backgroundColor: accents[choice % 3],
            foregroundColor: ink,
            side: BorderSide.none,
            textStyle: const TextStyle(fontWeight: FontWeight.bold),
            minimumSize: const Size(48, 46),
          ),
        ),
      ),
      home: const Dashboard(),
    ),
  );
}

class Dashboard extends StatefulWidget {
  final Store? source;
  const Dashboard({super.key, this.source});
  @override
  State<Dashboard> createState() => _DashboardState();
}

class _DashboardState extends State<Dashboard>
    with SingleTickerProviderStateMixin {
  late final store = widget.source ?? Store();
  late final AnimationController fx = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 790),
  );
  Timer? timer;
  bool ready = false, busy = false, online = false, register = false;
  int tab = 0;
  bool reminders = false;
  String? alarmVersion;
  Future<void> updateAlarms() async {
    if (widget.source != null) return;
    final version =
        "${store.sid}:${store.state['version']}:${iso(DateTime.now())}:$reminders";
    if (version == alarmVersion) return;
    await _device.invokeMethod(
      'reminders',
      reminders && store.me != null
          ? reminderTimes(store.state, DateTime.now())
          : <int>[],
    );
    alarmVersion = version;
  }

  String searchTerm = '';
  void setErrorMessage(String value) => setState(() => error = value);
  void filterHistory(String value) => setState(() => searchTerm = value);
  bool mask = false;
  void switchTab(int i) => setState(() {
    if (tab == 4 || i == 0) day = iso(DateTime.now());
    tab = i;
  });
  void toggleMask() => setState(() => mask = !mask);
  void pickDay(DateTime d) => setState(() => day = iso(d));
  String day = iso(DateTime.now()), error = '';
  final form = <String, String>{};
  List<Json> list(String k) => (store.state[k] as List).cast<Json>();
  List<Json> get wallets =>
      list('wallets').where((w) => !w['archived']).toList();
  List<Json> get spaces => (store.me!['spaces'] as List).cast<Json>();
  @override
  void initState() {
    super.initState();
    if (widget.source == null) {
      _device.setMethodCallHandler((call) async {
        if (call.method == 'quick' &&
            mounted &&
            ready &&
            !busy &&
            store.me != null &&
            !mask) {
          await createMoney('entry');
        }
      });
    }
    boot();
  }

  Future<void> boot() async {
    await store.init();
    if (widget.source == null) {
      reminders = await store.vault.read(key: 'reminders') == '1';
    }
    if (!mounted) return;
    setState(() => ready = true);
    if (store.token != null) {
      await run(() async {
        await store.profile();
        if (store.sid.isEmpty || !spaces.any((s) => s['id'] == store.sid)) {
          await store.select(spaces.first['id']);
        }
        await store.sync();
      });
    }
    if (!mounted) return;
    if (widget.source == null &&
        await _device.invokeMethod<bool>('initial') == true &&
        mounted &&
        store.me != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) createMoney('entry');
      });
      setState(() {});
    }
    if (reminders) await updateAlarms();
    if (!mounted) return;
    timer = Timer.periodic(const Duration(seconds: 25), (_) {
      if (store.me != null &&
          !busy &&
          ModalRoute.of(context)?.isCurrent == true) {
        run(store.sync);
      }
    });
  }

  @override
  void dispose() {
    if (widget.source == null) _device.setMethodCallHandler(null);
    timer?.cancel();
    fx.dispose();
    super.dispose();
  }

  Future<void> run(Future<void> Function() job) async {
    if (busy || !mounted) return;
    setState(() {
      busy = true;
      error = '';
    });
    try {
      await job();
      online = true;
      if (reminders) await updateAlarms();
    } on Rejected catch (e) {
      if (e.reason == 'Akses ruang sudah dicabut') {
        tab = 0;
      }
      if (e.reason == 'Login diperlukan') {
        store.me = null;
        tab = 0;
      }
      error = e.reason;
      await store.queued();
    } catch (e) {
      online = false;
      error = store.me == null
          ? 'Tidak terhubung ke server'
          : 'Offline · data terakhir ditampilkan';
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  void celebrate() {
    if (!mounted || MediaQuery.disableAnimationsOf(context)) return;
    fx.forward(from: 0);
    HapticFeedback.lightImpact();
  }

  Future<void> submit(Json c) => run(() async {
    final members =
        spaces.firstWhere((s) => s['id'] == store.sid)['members'] as List;
    final role = members
        .where((m) => m['user']['id'] == store.me!['id'])
        .firstOrNull?['role'];
    if (role == 'reader' ||
        (role == 'editor' &&
            [
              'delete',
              'restore',
              'settings',
              'budget',
              'stop',
            ].contains(c['type']))) {
      throw Rejected('Perlu izin pemilik ruang');
    }
    await store.enqueue(c);
    await store.sync();
    celebrate();
  });
  Widget button(String text, VoidCallback onTap) =>
      FilledButton(onPressed: busy ? null : onTap, child: Text(text));
  Widget field(
    String k,
    String label,
    Map<String, String> values, {
    bool number = false,
    bool password = false,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: TextFormField(
        key: ValueKey(k),
        initialValue: number && values[k] != null
            ? digits(int.parse(values[k]!))
            : values[k],
        obscureText: password,
        keyboardType: number
            ? TextInputType.number
            : k == 'email'
            ? TextInputType.emailAddress
            : null,
        inputFormatters: number
            ? [RupiahFormatter()]
            : [
                LengthLimitingTextInputFormatter(
                  k == 'email'
                      ? 180
                      : password
                      ? 100
                      : 70,
                ),
              ],
        decoration: InputDecoration(
          labelText: label.replaceAll(' (Rp)', ''),
          suffixIcon: number && k != 'payday'
              ? Builder(
                  builder: (c) => IconButton(
                    tooltip: 'Hitung nominal',
                    icon: const Icon(Icons.calculate_outlined),
                    onPressed: () async {
                      final result = await cashDialog(c, values[k] ?? '');
                      if (result != null && c.mounted) {
                        c
                            .findAncestorStateOfType<FormFieldState<String>>()
                            ?.didChange(digits(result));
                        values[k] = result.toString();
                      }
                    },
                  ),
                )
              : null,
          prefixText: number && k != 'payday' ? 'Rp ' : null,
          fillColor: night(context)
              ? const Color(0xff332e47)
              : number
              ? const Color(0xffefeaff)
              : Colors.white,
          prefixIcon: number
              ? null
              : Icon(
                  password
                      ? Icons.lock_outline
                      : k == 'email'
                      ? Icons.mail_outline
                      : Icons.edit_note_outlined,
                ),
        ),
        onChanged: (v) => values[k] = number
            ? v.replaceAll('.', '')
            : password
            ? v
            : v.trim(),
      ),
    );
  }

  Widget login() => ListView(
    padding: const EdgeInsets.all(22),
    children: [
      const Align(alignment: Alignment.centerRight, child: StyleControl()),
      box(
        yellow,
        Column(
          children: [
            const CikoDancer(width: 152),
            const Text(
              'Catet!',
              style: TextStyle(
                fontSize: 52,
                fontWeight: FontWeight.w900,
                fontStyle: FontStyle.italic,
              ),
            ),
            const Text('Duit sendiri dan keluarga, dalam satu tempat.'),
          ],
        ),
      ),
      if (register) field('name', 'Nama panggilan', form),
      field('email', 'Email', form),
      field(
        'password',
        'Kata sandi · minimal 8 karakter',
        form,
        password: true,
      ),
      button(
        register ? 'Daftar' : 'Masuk',
        () => run(() async {
          await store.login({
            'email': form['email'],
            'password': form['password'],
            if (register) 'name': form['name'],
          }, register);
          form.clear();
          await store.sync();
        }),
      ),
      if (!register)
        TextButton(
          onPressed: () => accountFlow('recover'),
          child: const Text('Lupa kata sandi?'),
        ),
      TextButton(
        onPressed: () => setState(() => register = !register),
        child: Text(register ? 'Sudah punya akun? Masuk' : 'Buat akun baru'),
      ),
    ],
  );
  Future<void> accountFlow(String mode) async {
    if (mode == 'recover') {
      final email = await sheet('Pulihkan akun', {'email': 'Email akun'});
      if (email == null) return;
      await run(() async {
        await store.api('account/recover', email);
      });
      if (error.isNotEmpty || !mounted) return;
      final reset = await sheet('Periksa email jika terdaftar', {
        'code': 'Kode sekali pakai',
        'password': 'Kata sandi baru',
      });
      if (reset != null) {
        await run(() async {
          await store.api('account/reset', {...reset, ...email});
          error = 'Masuk dengan kata sandi baru';
        });
      }
    } else if (mode == 'verify') {
      await run(() async {
        await store.api('account/verify', {});
      });
      if (error.isNotEmpty || !mounted) return;
      final code = await sheet('Verifikasi email', {'code': 'Kode email'});
      if (code != null) {
        await run(() async {
          await store.api('account/verify', code);
          await store.profile();
        });
      }
    } else {
      final body = await sheet('Ganti kata sandi', {
        'current': 'Kata sandi sekarang',
        'next': 'Kata sandi baru',
      });
      if (body != null) {
        await run(() async {
          await store.api('account/password', body);
          error = 'Kata sandi diperbarui';
        });
      }
    }
  }

  Future<Json?> sheet(
    String heading,
    Map<String, String> fields, {
    Map<String, String> defaults = const {},
    Map<String, Map<String, String>> choices = const {},
  }) async {
    bool split = false;
    final v = {...defaults};
    for (final e in choices.entries) {
      if (!fields.containsKey(e.key)) continue;
      v.putIfAbsent(e.key, () => e.value.keys.first);
    }
    final numbers = {
      'floor',
      'payday',
      'actual',
      'opening',
      'amount',
      'fee',
      'daily',
      'target',
    };
    return showModalBottomSheet<Json>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, refresh) => SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(
            20,
            20,
            20,
            24 + MediaQuery.viewInsetsOf(ctx).bottom,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(heading, style: title),
              const SizedBox(height: 18),
              for (final e in fields.entries)
                if (e.key == 'flow')
                  Padding(
                    padding: const EdgeInsets.only(bottom: 20),
                    child: SwitchBar(
                      options: choices['flow']!,
                      value: v['flow']!,
                      onSelect: (flow) => refresh(() {
                        if (flow != v['flow']) {
                          v['flow'] = flow;
                          if (fields.containsKey('category')) {
                            v['category'] = categories(store, flow).keys.first;
                          }
                        }
                      }),
                    ),
                  )
                else if (choices.containsKey(e.key)) ...[
                  if (e.key == 'category')
                    Align(
                      alignment: Alignment.centerRight,
                      child: TextButton.icon(
                        onPressed: () async {
                          final flow = v['flow']!;
                          final name = await newCategory(
                            ctx,
                            flow,
                            categories(store, flow).keys,
                          );
                          if (name == null || !ctx.mounted) return;
                          await run(() async {
                            await store.enqueue({
                              'type': 'category',
                              'flow': flow,
                              'name': name,
                            });
                            if (ctx.mounted) {
                              refresh(() => v['category'] = name);
                            }
                            await store.sync();
                          });
                        },
                        icon: const Icon(Icons.add),
                        label: const Text('Buat kategori'),
                      ),
                    ),
                  Builder(
                    builder: (ctx) {
                      final cat = e.key == 'category';
                      final options = cat
                          ? categories(store, v['flow']!)
                          : choices[e.key]!;
                      Widget leading(String id) =>
                          !['to', 'wallet', 'storage'].contains(e.key) ||
                              id == 'outside'
                          ? const Icon(Icons.sell_outlined)
                          : Brand(
                              walletLogo(
                                wallets.firstWhere((w) => w['id'] == id),
                              ),
                            );
                      return pickField(
                        e.value,
                        options[v[e.key]] ?? v[e.key]!,
                        leading(v[e.key]!),
                        () async {
                          final selected = await chooseItem(
                            ctx,
                            e.value,
                            options,
                            v[e.key]!,
                            leading,
                          );
                          if (ctx.mounted && selected != null) {
                            refresh(() => v[e.key] = selected);
                          }
                        },
                      );
                    },
                  ),
                ] else if (e.key == 'date' || e.key == 'due')
                  pickField(
                    e.value,
                    DateFormat(
                      'EEEE, d MMMM yyyy',
                      'id_ID',
                    ).format(DateTime.parse(v[e.key]!)),
                    const Icon(Icons.calendar_month),
                    () async {
                      final due = e.key == 'due';
                      final d = await showDatePicker(
                        context: ctx,
                        firstDate: due
                            ? DateUtils.dateOnly(DateTime.now())
                            : DateTime(2000),
                        lastDate: due ? DateTime(2100) : DateTime.now(),
                        initialDate: DateTime.parse(v[e.key]!),
                      );
                      if (ctx.mounted && d != null) {
                        refresh(() => v[e.key] = iso(d));
                      }
                    },
                  )
                else
                  field(
                    e.key,
                    e.value,
                    v,
                    number: numbers.contains(e.key),
                    password: ['current', 'next', 'password'].contains(e.key),
                  ),
              if (fields.containsKey('category')) ...[
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: split,
                  onChanged: (a) => refresh(() {
                    split = a == true;
                    v.remove('second');
                    v.remove('portion');
                  }),
                  title: const Text('Bagi ke dua kategori'),
                ),
                if (split) ...[
                  field('second', 'Kategori kedua', v),
                  field('portion', 'Bagian kategori kedua', v, number: true),
                ],
              ],
              FilledButton(
                onPressed: () {
                  if (busy) return;
                  for (final k in fields.keys) {
                    if ((v[k] ?? '').isEmpty ||
                        (numbers.contains(k) &&
                            (int.tryParse(v[k]!) ?? 0) <
                                ([
                                      'fee',
                                      'floor',
                                      'actual',
                                      'opening',
                                    ].contains(k)
                                    ? 0
                                    : 1))) {
                      ScaffoldMessenger.of(ctx).showSnackBar(
                        SnackBar(content: Text('Periksa ${fields[k]}')),
                      );
                      return;
                    }
                  }
                  if (split &&
                      ((v['second'] ?? '').isEmpty ||
                          v['second'] == v['category'] ||
                          (int.tryParse(v['portion'] ?? '') ?? 0) < 1 ||
                          int.parse(v['portion']!) >=
                              int.parse(v['amount']!))) {
                    ScaffoldMessenger.of(ctx).showSnackBar(
                      const SnackBar(
                        content: Text('Periksa kategori kedua dan bagiannya'),
                      ),
                    );
                    return;
                  }
                  Navigator.pop(ctx, <String, dynamic>{
                    if (split)
                      'split': {
                        'category': v.remove('second'),
                        'amount': int.parse(v.remove('portion')!),
                      },
                    for (final e in v.entries)
                      e.key: numbers.contains(e.key)
                          ? int.parse(e.value)
                          : e.value,
                  });
                },
                child: const Text('Simpan'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Map<String, String> get names => {
    for (final w in wallets)
      w['id'] as String: '${w['name']} · ${rp(w['balance'] - w['reserved'])}',
  };
  Future<void> wallet([Json? w]) async {
    final data = await showModalBottomSheet<Json>(
      context: context,
      showDragHandle: true,
      useSafeArea: true,
      isScrollControlled: true,
      builder: (_) => WalletEditor(wallet: w),
    );
    if (data != null) {
      await submit({
        'type': w == null ? 'wallet' : 'edit',
        if (w != null) 'wallet': w['id'],
        ...data,
      });
    }
  }

  Future<void> entry({bool move = false}) async {
    if (mask) {
      toggleMask();
      return;
    }
    if (wallets.isEmpty) return wallet();
    bool external = false;
    if (move) {
      final mode = await showModalBottomSheet<String>(
        context: context,
        showDragHandle: true,
        builder: (ctx) => SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('Transfer', style: title),
              ListTile(
                leading: const Icon(Icons.person_outline),
                title: const Text('Ke orang lain'),
                subtitle: const Text('Catat pengeluaran dengan nama penerima'),
                onTap: () => Navigator.pop(ctx, 'send'),
              ),
              ListTile(
                enabled: wallets.length > 1,
                leading: const Icon(Icons.swap_horiz),
                title: const Text('Dompet sendiri'),
                subtitle: Text(
                  wallets.length > 1
                      ? 'Hanya biaya admin masuk pengeluaran'
                      : 'Perlu dua dompet aktif',
                ),
                onTap: () => Navigator.pop(ctx, 'own'),
              ),
            ],
          ),
        ),
      );
      if (mode == null || !mounted) return;
      external = mode == 'send';
    }
    final data = await sheet(
      external
          ? 'Kirim ke orang lain'
          : move
          ? 'Transfer / top up'
          : 'Catet baru',
      {
        if (!move) ...{
          'flow': 'Jenis',
          'name': 'Catatan',
          'category': 'Kategori',
          'method': 'Metode pembayaran',
        },
        'amount': 'Nominal (Rp)',
        'wallet': 'Dompet',
        if (external) ...{
          'recipient': 'Nama penerima',
          'purpose': 'Kategori kiriman',
        },
        if (move && !external) 'to': 'Tujuan',
        if (move) 'fee': 'Biaya admin (Rp)',
        'date': 'Tanggal',
      },
      defaults: {
        'date': tab != 1 || day.compareTo(iso(DateTime.now())) > 0
            ? iso(DateTime.now())
            : day,
        if (external) 'purpose': 'Kirim uang',
        if (move) 'fee': '0',
        if (move && !external) 'to': wallets[1]['id'],
      },
      choices: {
        'wallet': names,
        if (move && !external) 'to': names,
        'flow': {'out': 'Pengeluaran', 'in': 'Pemasukan'},
        'category': categories(store, 'out'),
        'method': {
          for (final k in [
            'Standar',
            'QRIS',
            'Kartu debit',
            'Transfer',
            'Tunai',
            'Virtual account',
          ])
            k: k,
        },
      },
    );
    if (data != null) {
      if (move && data['to'] == data['wallet']) {
        setState(() => error = 'Pilih dua dompet berbeda');
        return;
      }
      day = data['date'];
      if (data['method'] == 'Standar') data.remove('method');
      if (external) data['category'] = data.remove('purpose');
      await submit({
        'type': external
            ? 'send'
            : move
            ? 'transfer'
            : 'entry',
        ...data,
      });
    }
  }

  Future<void> createPlan(bool trust) async {
    if (!trust && wallets.isEmpty) return wallet();
    final data = await sheet(
      trust ? 'Titip Bayar' : 'Buat tujuan',
      {
        'name': 'Keperluan',
        'target': 'Target (Rp)',
        if (trust) ...{
          'owner': 'Penitip',
          'storage': 'Simpan titipan di',
          'daily': 'Cicilan harian (Rp)',
          'due': 'Jatuh tempo',
        } else
          'wallet': 'Dompet',
      },
      choices: {
        'wallet': names,
        'storage': {'outside': 'Terpisah dari dompet', ...names},
      },
      defaults: trust
          ? {'due': iso(DateTime.now().add(const Duration(days: 30)))}
          : {},
    );
    if (!trust &&
        data != null &&
        mounted &&
        await verify('Tetapkan tanggal target?') &&
        mounted) {
      final first = DateUtils.dateOnly(DateTime.now());
      final picked = await showDatePicker(
        context: context,
        firstDate: first,
        lastDate: DateTime(2100),
        initialDate: first.add(const Duration(days: 90)),
      );
      if (picked != null) data['deadline'] = iso(picked);
    }
    if (data?['storage'] == 'outside') data!.remove('storage');
    if (data != null) await submit({'type': trust ? 'trust' : 'goal', ...data});
  }

  Future<void> movement(Json p, String action, String label) async {
    final left = p['target'] - p['used'] - p['held'];
    final n = action == 'deposit'
        ? math.min<int>(left, p['daily'] ?? 0)
        : p['held'];
    final data = await sheet(
      label,
      {'amount': 'Nominal (Rp)', if (action == 'pay') 'recipient': 'Penerima'},
      defaults: {if (n > 0) 'amount': '$n'},
    );
    if (data != null) {
      await submit({
        'type': action,
        'date': iso(DateTime.now()),
        'plan': p['id'],
        ...data,
      });
    }
  }

  Widget record(Json r) => ListTile(
    onTap: mask ? null : () => rowOptions(r),
    contentPadding: EdgeInsets.zero,
    leading: CircleAvatar(
      backgroundColor: r['amount'] < 0
          ? coral
          : r['amount'] > 0
          ? green
          : lilac,
      child: Icon(
        r['amount'] < 0
            ? Icons.north_east
            : r['amount'] > 0
            ? Icons.south_west
            : Icons.savings_outlined,
        color: ink,
      ),
    ),
    title: Text(r['name'], style: const TextStyle(fontWeight: FontWeight.bold)),
    subtitle: Text(
      "${r['by']} · ${r['category']} · ${r['date']} ${r['method'] ?? ''}",
    ),
    trailing: ConstrainedBox(
      constraints: BoxConstraints(
        maxWidth: MediaQuery.sizeOf(context).width * .32,
      ),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Text(
          mask ? '••••••' : signedMoney(r['delta'] ?? r['amount']),
          style: const TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
    ),
  );
  Widget plans(bool trust) {
    final items = list('plans')
        .where((x) => (x['owner'] != null) == trust)
        .toList();
    if (trust) {
      items.sort((a, b) {
        if (_completed(a) != _completed(b)) return _completed(a) ? 1 : -1;
        return (a['due'] as String).compareTo(b['due']);
      });
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          trust
              ? 'Uang milik penitip, terpisah dari saldo.'
              : 'Sisihkan uang tanpa menambah pengeluaran.',
        ),
        const SizedBox(height: 12),
        button(
          trust ? 'Tambah penitip' : 'Buat tujuan',
          () => createPlan(trust),
        ),
        const SizedBox(height: 16),
        for (final (index, g) in items.indexed)
          MoneyTile(
            index,
            g,
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (g['storage'] != null)
                  Text(
                    "Dompet · ${wallets.where((w) => w['id'] == g['storage']).firstOrNull?['name'] ?? 'Arsip'}",
                  ),
                if (g['deadline'] != null)
                  Text(
                    "Target ${g['deadline']} · ${rp(((g['target'] - g['held'] - g['used']) / math.max(1, DateTime.parse(g['deadline']).difference(DateUtils.dateOnly(DateTime.now())).inDays)).ceil())}/hari",
                  ),
                if (trust)
                  Text("${g['owner']} · ${rp(g['daily'])}/hari · ${g['due']}"),
                Text(
                  "${rp(g['held'])} dari ${rp(g['target'])} · Terpakai ${rp(g['used'])}",
                ),
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  child: LinearProgressIndicator(
                    value: (g['held'] + g['used']) / g['target'],
                    minHeight: 10,
                    color: ink,
                    backgroundColor: paper,
                  ),
                ),
                Wrap(
                  spacing: 6,
                  children: [
                    if (g['held'] + g['used'] < g['target'])
                      button(
                        trust ? 'Cicil' : 'Sisihkan',
                        () => movement(g, 'deposit', 'Setor'),
                      ),
                    if (g['held'] > 0 &&
                        (!trust ||
                            g['due'].compareTo(store.me!['today']) <= 0)) ...[
                      button(
                        trust ? 'Bayar' : 'Pakai',
                        () => movement(
                          g,
                          trust ? 'pay' : 'spend',
                          trust ? 'Bayarkan' : 'Pakai tabungan',
                        ),
                      ),
                      button(
                        trust ? 'Serahkan' : 'Tarik',
                        () => movement(
                          g,
                          trust ? 'return' : 'withdraw',
                          trust ? 'Serahkan ke penitip' : 'Tarik',
                        ),
                      ),
                    ],
                  ],
                ),
                activity(list('rows').where((r) => r['plan'] == g['id'])),
              ],
            ),
            key: ValueKey(g['id']),
            today: store.me!['today'],
            previousCompleted: index > 0 && _completed(items[index - 1]),
            mask: mask,
          ),
      ],
    );
  }

  Future<void> family(bool join) async {
    final data = await sheet(
      join ? 'Gabung keluarga' : 'Buat keluarga',
      join ? {'code': 'Kode undangan'} : {'name': 'Nama keluarga'},
    );
    if (data == null) return;
    await run(() async {
      final space = await store.api('family', data);
      await store.profile();
      await store.select(space['id']);
      tab = 0;
      await store.sync();
    });
  }

  Future<void> invite() => run(() async {
    final data = await store.api('space/${store.sid}/invite', {});
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Kode sekali pakai · 15 menit'),
        content: SelectableText(data['code']),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c),
            child: const Text('Tutup'),
          ),
        ],
      ),
    );
  });
  Future<void> discard(Json item) async {
    final result = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Batalkan catatan lokal?'),
        content: const Text(
          'Jika server sudah menerima catatan, transaksi di server tetap tersimpan.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c, false),
            child: const Text('Kembali'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(c, true),
            child: const Text('Batalkan'),
          ),
        ],
      ),
    );
    if (result == true) {
      await run(() async {
        await store.db.delete('queue', where: 'id=?', whereArgs: [item['id']]);
        await store.queued();
        await store.sync();
      });
    }
  }

  Widget archivePanel(List<Json> rows) {
    final archived = list('wallets').where((w) => w['archived'] == true);
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: ExpansionTile(
        backgroundColor: Theme.of(context).colorScheme.surface,
        collapsedBackgroundColor: Theme.of(context)
            .colorScheme
            .surfaceContainer,
        collapsedShape: RoundedRectangleBorder(
          side: const BorderSide(color: Colors.black12),
          borderRadius: BorderRadius.circular(16),
        ),
        leading: const Icon(Icons.inventory_2_outlined),
        title: Text('Arsip dompet (${archived.length})'),
        children: [
          if (archived.isEmpty)
            const ListTile(title: Text('Belum ada dompet di arsip.')),
          for (final w in archived)
            box(
              lilac,
              Column(
                children: [
                  walletHeader(w),
                  Text('Saldo ${rp(w['balance'])}'),
                  activity(
                    rows.where(
                      (r) => r['wallet'] == w['id'] || r['to'] == w['id'],
                    ),
                    wallet: w['id'],
                  ),
                  button(
                    'Pulihkan',
                    () => submit({'type': 'restore', 'wallet': w['id']}),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Widget dashboard() {
    if (mask && tab != 0 && tab != 3) {
      return Center(
        child: button('Tampilkan nominal untuk melanjutkan', toggleMask),
      );
    }
    final space = spaces.firstWhere(
      (s) => s['id'] == store.sid,
      orElse: () => spaces.first,
    );
    final total = wallets.fold<int>(0, (n, w) => n + (w['balance'] as int));
    final held = wallets.fold<int>(0, (n, w) => n + (w['reserved'] as int));
    final rows = list('rows');
    final month = rows.where((r) => r['date'].startsWith(day.substring(0, 7)));
    final date = DateTime.parse(day);
    int sum(Iterable<Json> a) =>
        a.fold<int>(0, (n, r) => n + (r['amount'] as int));
    final today = rows.where((r) => r['date'] == day);

    return RefreshIndicator(
      onRefresh: () => run(() async {
        await store.profile();
        await store.sync();
      }),
      child: ListView(
        key: ValueKey(tab),
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              if (tab == 0) ...[
                CircleAvatar(
                  radius: 17,
                  backgroundColor: const Color(0xff93756b),
                  foregroundColor: paper,
                  child: Text(
                    store.me!['name'].toString().characters.first.toUpperCase(),
                  ),
                ),
                const SizedBox(width: 9),
              ],
              Expanded(
                child: Text(
                  tab == 0
                      ? 'Halo, ${store.me!['name']}!'
                      : [
                          '',
                          'Kalender',
                          '',
                          'Dompet',
                          'Insight',
                          'Keluarga',
                          'Tabungan',
                          'Titip Bayar',
                          ..._pages,
                        ][tab],
                  overflow: TextOverflow.ellipsis,
                  style: title.copyWith(fontSize: tab == 0 ? 17 : 21),
                ),
              ),
              const StyleControl(),
              Flexible(
                child: OutlinedButton(
                  onPressed: () => setState(() => tab = 5),
                  child: Text(space['name'], overflow: TextOverflow.ellipsis),
                ),
              ),
              IconButton(
                onPressed: busy ? null : () => run(store.sync),
                icon: Icon(online ? Icons.sync : Icons.cloud_off),
              ),
            ],
          ),
          if (!mask && store.pending.isNotEmpty) Text(projectedBalance(total)),
          if (!mask && store.pending.isNotEmpty)
            ExpansionTile(
              title: Text('${store.pending.length} menunggu sinkronisasi'),
              subtitle: const Text('Belum masuk saldo'),
              children: [
                for (final p in store.pending)
                  ListTile(
                    title: Text(
                      (jsonDecode(p['body']) as Map).entries
                          .where((e) => e.key != 'logo')
                          .map((e) => e.value)
                          .join(' · '),
                    ),
                    trailing: IconButton(
                      onPressed: busy ? null : () => discard(p),
                      icon: const Icon(Icons.close),
                    ),
                  ),
              ],
            ),
          const SizedBox(height: 10),
          if (tab == 0 || tab == 3) ...[
            summaryCard(space, total, total - held),
            if (tab == 0) quickLinks() else const SizedBox(height: 14),
            if (wallets.isEmpty)
              const Padding(
                padding: EdgeInsets.all(12),
                child: Text(
                  "Mulai dengan uang tunai, bank atau e-money. Cukup isi saldo awal.",
                ),
              ),
            if (wallets.isEmpty)
              button('Tambah dompet pertama', () => wallet()),
          ],
          if (tab == 0 && store.state['forecast'] != null && !mask) dailyCard(),
          if (tab == 0 && !mask && store.state['forecast'] != null)
            Wrap(
              alignment: WrapAlignment.spaceEvenly,
              children: [
                for (final mode in ['Tanya Ciko', 'Kesehatan', 'Catet Wrapped'])
                  TextButton(onPressed: () => brief(mode), child: Text(mode)),
              ],
            ),
          if (tab >= 8) plannerTab(),
          if (tab == 0)
            Container(
              margin: const EdgeInsets.symmetric(vertical: 10),
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 13),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: Colors.black12),
              ),
              child: Row(
                children: [
                  for (final plus in [true, false])
                    Expanded(
                      child: Row(
                        children: [
                          CircleAvatar(
                            radius: 16,
                            backgroundColor: plus
                                ? const Color(0xffe0f8ee)
                                : const Color(0xffffeee3),
                            child: Icon(
                              plus ? Icons.south_west : Icons.north_east,
                              color: plus ? Colors.green : Colors.deepOrange,
                              size: 17,
                            ),
                          ),
                          const SizedBox(width: 6),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${plus ? 'Masuk' : 'Keluar'} · ${date.month}/${date.year}',
                                  style: const TextStyle(fontSize: 11),
                                ),
                                FittedBox(
                                  child: Text(
                                    mask
                                        ? '••••'
                                        : rp(
                                            sum(
                                              month.where(
                                                (r) => plus
                                                    ? r['amount'] > 0
                                                    : r['amount'] < 0,
                                              ),
                                            ).abs(),
                                          ),
                                    style: const TextStyle(
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          if (tab == 0) streakCard(rows),
          if (tab == 0 || tab == 1) ...[
            if (tab == 1)
              CashCalendar(
                date: date,
                rows: month.toList(),
                pick: pickDay,
                due: [
                  ...((store.state['schedules'] as List?) ?? [])
                      .cast<Json>()
                      .where((a) => a['closed'] != true),
                  ...((store.state['debts'] as List?) ?? []).cast<Json>().where(
                    (a) => a['left'] > 0,
                  ),
                  ...list(
                    'plans',
                  ).where((a) => a['due'] != null && a['used'] < a['target']),
                ],
              ),
            const SizedBox(height: 12),
            Text(DateFormat('d MMMM yyyy', 'id_ID').format(date), style: title),
            if (today.isEmpty) const Text('Belum ada catatan.'),
            ...today.map(record),
          ],
          if (tab == 3) ...[
            for (final (index, w) in wallets.indexed)
              MoneyTile(
                index,
                w,
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      mask
                          ? 'Saldo disembunyikan'
                          : "Disisihkan ${rp(w['reserved'])}",
                    ),
                    Wrap(
                      children: [
                        TextButton(
                          onPressed: () => wallet(w),
                          child: const Text('Edit'),
                        ),
                        if (w['balance'] == 0)
                          TextButton(
                            onPressed: () async {
                              final yes = await showDialog<bool>(
                                context: context,
                                builder: (ctx) => AlertDialog(
                                  title: Text(
                                    "Hapus atau arsipkan ${w['name']}?",
                                  ),
                                  actions: [
                                    TextButton(
                                      onPressed: () =>
                                          Navigator.pop(ctx, false),
                                      child: const Text('Batal'),
                                    ),
                                    TextButton(
                                      onPressed: () => Navigator.pop(ctx, true),
                                      child: const Text('Lanjut'),
                                    ),
                                  ],
                                ),
                              );
                              if (yes == true) {
                                await submit({
                                  'type': 'delete',
                                  'wallet': w['id'],
                                });
                              }
                            },
                            child: Text(w['linked'] ? 'Arsipkan' : 'Hapus'),
                          ),
                      ],
                    ),
                    activity(
                      rows.where(
                        (r) => r['wallet'] == w['id'] || r['to'] == w['id'],
                      ),
                      wallet: w['id'],
                    ),
                  ],
                ),
                mask: mask,
                key: ValueKey(w['id']),
              ),
            const SizedBox(height: 16),
            archivePanel(rows),
            if (wallets.isNotEmpty) button('Tambah dompet', () => wallet()),
            if (wallets.isNotEmpty)
              button('Transfer / top up', () => entry(move: true)),
          ],
          if (tab == 4)
            InsightView(
              rows: rows,
              date: date,
              onMonth: (d) => setState(() => day = iso(d)),
            ),
          if (tab == 4 && store.state['forecast']?['flow'] != null)
            flowReport(),
          if (tab == 5) ...[
            Text("Halo, ${store.me!['name']}", style: title),
            for (final s in spaces)
              ListTile(
                title: Text(s['name']),
                subtitle: Text(
                  (s['members'] as List)
                      .map((m) => m['user']['name'])
                      .join(' & '),
                ),
                trailing: s['id'] == store.sid ? const Icon(Icons.check) : null,
                onTap: () => run(() async {
                  await store.select(s['id']);
                  tab = 0;
                  await store.sync();
                }),
              ),
            if (space['family']) ...[
              if (store.state['forecast'] != null)
                sharedCenter(store.state['forecast']),
              for (final who
                  in month.map((r) => r['actorId'] ?? r['by']).toSet())
                ExpansionTile(
                  title: Text(
                    month.firstWhere(
                      (r) => (r['actorId'] ?? r['by']) == who,
                    )['by'],
                  ),
                  subtitle: Text(
                    'Selisih ${rp(sum(month.where((r) => (r['actorId'] ?? r['by']) == who)))}',
                  ),
                  children: month
                      .where((r) => (r['actorId'] ?? r['by']) == who)
                      .map(record)
                      .toList(),
                ),
              if ((space['members'] as List).any(
                (m) =>
                    m['user']['id'] == store.me!['id'] && m['role'] == 'owner',
              ))
                for (final m in (space['members'] as List).where(
                  (m) => m['user']['id'] != store.me!['id'],
                ))
                  ListTile(
                    title: Text(m['user']['name']),
                    subtitle: Text(
                      m['role'] == 'reader' ? 'Hanya lihat' : 'Bisa mencatat',
                    ),
                    trailing: PopupMenuButton<String>(
                      itemBuilder: (_) => const [
                        PopupMenuItem(
                          value: 'reader',
                          child: Text('Hanya lihat'),
                        ),
                        PopupMenuItem(
                          value: 'editor',
                          child: Text('Bisa mencatat'),
                        ),
                        PopupMenuItem(
                          value: 'remove',
                          child: Text('Cabut akses'),
                        ),
                      ],
                      onSelected: (role) async {
                        if (await verify('Ubah akses anggota ini?')) {
                          await run(() async {
                            await store.api('space/${store.sid}/member', {
                              'target': m['user']['id'],
                              'role': role,
                            });
                            await store.profile();
                          });
                        }
                      },
                    ),
                  ),
              button('Undang pasangan', invite),
            ],
            SwitchListTile(
              title: const Text('Pengingat ruang aktif'),
              subtitle: const Text(
                'Pukul 09.00 pada H-7, H-3, H-1 dan hari jatuh tempo. Buka lagi setelah HP restart.',
              ),
              value: reminders,
              onChanged: (v) async {
                if (v && await _device.invokeMethod<bool>('allow') != true) {
                  if (mounted) {
                    setErrorMessage('Aktifkan izin notifikasi Catet');
                  }
                  return;
                }
                await store.vault.write(key: 'reminders', value: v ? '1' : '0');
                if (!mounted) return;
                setState(() => reminders = v);
                await updateAlarms();
              },
            ),
            ValueListenableBuilder<bool?>(
              valueListenable: _lock,
              builder: (ctx, value, _) => SwitchListTile(
                title: const Text('Kunci aplikasi'),
                subtitle: const Text('PIN perangkat atau biometrik'),
                value: value == true,
                onChanged: (v) async {
                  if (await _device.invokeMethod<bool>('unlock') != true) {
                    if (mounted) {
                      setErrorMessage(
                        'Aktifkan kunci perangkat dan verifikasi identitas',
                      );
                    }
                    return;
                  }
                  await store.vault.write(
                    key: 'app-lock',
                    value: v ? '1' : '0',
                  );
                  await _device.invokeMethod('privacy', v);
                  _lock.value = v;
                },
              ),
            ),
            button(
              'Keluar di perangkat lain',
              () => run(() async {
                await store.api('sessions/revoke', {});
              }),
            ),
            if (store.me!['mail'] == true && store.me!['verified'] != true)
              button('Verifikasi email', () => accountFlow('verify')),
            button('Ganti kata sandi', () => accountFlow('password')),
            button('Buat keluarga', () => family(false)),
            button('Gabung keluarga', () => family(true)),
            TextButton(
              onPressed: () => run(() async {
                await store.logout();
                tab = 0;
              }),
              child: const Text('Keluar akun'),
            ),
          ],
          if (tab == 6 || tab == 7) plans(tab == 7),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Stack(
        children: [
          Column(
            children: [
              if (busy) const LinearProgressIndicator(),
              if (error.isNotEmpty)
                Container(
                  width: double.infinity,
                  color: coral,
                  padding: const EdgeInsets.all(10),
                  child: Text(error, style: const TextStyle(color: ink)),
                ),
              Expanded(
                child: !ready
                    ? const Center(child: CircularProgressIndicator())
                    : store.me == null
                    ? login()
                    : dashboard(),
              ),
            ],
          ),
          Positioned.fill(
            child: IgnorePointer(child: CustomPaint(painter: Burst(fx))),
          ),
        ],
      ),
    ),
    bottomNavigationBar: store.me == null
        ? null
        : NavigationBar(
            selectedIndex: tab > 4 ? 0 : tab,
            onDestinationSelected: (i) {
              if (busy) return;
              if (i == 2) {
                entry();
              } else {
                switchTab(i);
              }
            },
            destinations: const [
              NavigationDestination(
                icon: Icon(Icons.home_outlined),
                label: 'Beranda',
              ),
              NavigationDestination(
                icon: Icon(Icons.calendar_month),
                label: 'Kalender',
              ),
              NavigationDestination(
                icon: CircleAvatar(
                  backgroundColor: yellow,
                  child: Icon(Icons.add, color: ink),
                ),
                label: 'Catet',
              ),
              NavigationDestination(
                icon: Icon(Icons.wallet_outlined),
                label: 'Dompet',
              ),
              NavigationDestination(
                icon: Icon(Icons.bar_chart),
                label: 'Insight',
              ),
            ],
          ),
  );
}

class Burst extends CustomPainter {
  final Animation<double> tween;
  Burst(this.tween) : super(repaint: tween);
  @override
  void paint(Canvas canvas, Size size) {
    final t = tween.value;
    if (t <= 0 || t >= 1) return;
    for (int i = 0; i < 42; i++) {
      final angle = i * 2.4, r = (80 + i * 3) * (1 - math.pow(1 - t, 3));
      final center = Offset(
        size.width / 2 + r * math.cos(angle),
        size.height * .4 + r * math.sin(angle) - 125 * t + 210 * t * t,
      );
      final paint = Paint()
        ..color = [
          yellow,
          teal,
          coral,
          lilac,
          green,
        ][i % 5].withValues(alpha: 1 - t * t);
      canvas.drawCircle(center, 6, paint);
      paint
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.4
        ..color = ink.withValues(alpha: 1 - t * t);
      canvas.drawCircle(center, 6, paint);
    }
  }

  @override
  bool shouldRepaint(Burst old) => old.tween != tween;
}
