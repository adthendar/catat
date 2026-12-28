import 'package:catet/main.dart';
import 'package:catet/store.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'navigation_test.dart' show DemoStore;

class PlannerStore extends DemoStore {
  @override
  Future<void> init() async {
    await super.init();
    state.addAll({
      'schedules': [],
      'debts': [],
      'forecast': {
        'daily': 50000,
        'safe': 350000,
        'remaining': 7,
        'until': '2027-01-01',
        'budgets': [],
        'free': 350000,
        'bills': 0,
        'loans': 0,
        'floor': 0,
      },
      'settings': {'payday': 1},
    });
  }
}

void main() {
  test('Receipt and Indonesian dictation produce drafts', () {
    final wallets = <Json>[
      {'name': 'BCA', 'id': 'w'},
    ];
    expect(
      suggestEntry('Kopi 15rb pakai BCA', false, wallets)['amount'],
      '15000',
    );
    expect(suggestEntry('Gaji 8 juta', false, wallets)['amount'], '8000000');
    expect(
      suggestEntry(
        'Warung\nNo. 99000\nTOTAL Rp 25.000,00',
        true,
        wallets,
      )['amount'],
      '25000',
    );
    expect(
      suggestEntry('Warung 8888', true, wallets).containsKey('amount'),
      false,
    );
  });
  test('Cache and queue payload round trips', () async {
    final store = Store();
    store.localKey = await store.cipher.newSecretKey();
    final sealed = await store.seal('test saldo', 'cache:x');
    expect(await store.reveal(sealed, 'cache:x'), 'test saldo');
  });
  test('Only future reminders for active plans', () {
    final times = reminderTimes({
      'debts': [
        {'due': '2027-01-10', 'left': 100},
        {'due': '2027-01-11', 'left': 0},
      ],
      'schedules': [
        {'due': '2027-01-10', 'closed': false},
      ],
    }, DateTime(2027, 1, 4));
    expect(times.map((v) => DateTime.fromMillisecondsSinceEpoch(v).day), [
      7,
      9,
      10,
    ]);
  });
  testWidgets('Planning screens and budget command', (t) async {
    await initializeDateFormatting('id_ID');
    await t.binding.setSurfaceSize(const Size(360, 800));
    final store = PlannerStore();
    await t.pumpWidget(MaterialApp(home: Dashboard(source: store)));
    await t.pumpAndSettle();
    for (final tab in ['Tagihan', 'Utang', 'Budget']) {
      await t.ensureVisible(find.text(tab));
      await t.tap(find.text(tab));
      await t.pumpAndSettle();
      if (tab != 'Budget') {
        await t.tap(find.text('Beranda'));
        await t.pumpAndSettle();
      }
    }
    await t.tap(find.text('Atur anggaran'));
    await t.pumpAndSettle();
    await t.enterText(find.byKey(const ValueKey('purpose')), 'Makan');
    await t.enterText(find.byKey(const ValueKey('amount')), '200000');
    await t.ensureVisible(find.text('Simpan'));
    await t.tap(find.text('Simpan'));
    await t.pumpAndSettle();
    expect(store.submitted?['category'], 'Makan');
    expect(store.submitted?['type'], 'budget');
    await t.pumpWidget(const SizedBox());
  });
}
