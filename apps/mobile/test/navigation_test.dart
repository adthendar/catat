import 'package:catet/main.dart';
import 'package:catet/store.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';

class DemoStore extends Store {
  Json? submitted;
  @override
  Future<void> init() async {
    sid = 's';
    me = {
      'name': 'Ibu',
      'today': iso(DateTime.now()),
      'spaces': [
        {
          'name': 'Rumah',
          'id': 's',
          'family': true,
          'members': [
            {
              'user': {'name': 'Ibu'},
            },
          ],
        },
      ],
    };
    state = {
      'wallets': <Json>[
        {
          'name': 'GoPay',
          'kind': 'E-money',
          'balance': 350000,
          'opening': 350000,
          'id': 'w',
          'archived': false,
          'linked': false,
          'reserved': 0,
        },
      ],
      'plans': [],
      'rows': [],
    };
  }

  @override
  Future<void> enqueue(Json c) async {
    submitted = c;
  }

  @override
  Future<void> sync() async {}
}

void main() {
  testWidgets(
    'Titip Bayar shows nearest due date first and completed cards last',
    (t) async {
      await initializeDateFormatting('id_ID');
      await t.binding.setSurfaceSize(const Size(360, 800));
      final store = DemoStore();
      await t.pumpWidget(MaterialApp(home: Dashboard(source: store)));
      await t.pumpAndSettle();
      final day = DateTime.parse(store.me!['today']);
      Json plan(String name, int days, {bool done = false}) => {
        'id': name,
        'name': name,
        'owner': 'Sari',
        'daily': 10000,
        'held': 0,
        'target': 50000,
        'used': done ? 50000 : 0,
        'due': iso(day.add(Duration(days: days))),
      };
      store.state['plans'] = [
        plan('Gas LPG', 0, done: true),
        plan('Listrik PLN', 13),
        plan('BPJS Kesehatan', 3),
      ];
      await t.tap(find.text('Titip Bayar'));
      await t.pumpAndSettle();
      final tiles = t.widgetList<MoneyTile>(find.byType(MoneyTile));
      expect(tiles.map((x) => x.item['name']), [
        'BPJS Kesehatan',
        'Listrik PLN',
        'Gas LPG',
      ]);
      expect(find.text('3 hari lagi'), findsOneWidget);
      expect(find.text('Selesai'), findsOneWidget);
      await t.tap(find.text('BPJS Kesehatan'));
      await t.pumpAndSettle();
      expect(find.text('Cicil'), findsOneWidget);
      await t.pumpWidget(const SizedBox());
    },
  );
  testWidgets('Single wallet can record a named transfer with admin fee', (
    t,
  ) async {
    await initializeDateFormatting('id_ID');
    await t.binding.setSurfaceSize(const Size(360, 800));
    final store = DemoStore();
    await t.pumpWidget(MaterialApp(home: Dashboard(source: store)));
    await t.pumpAndSettle();
    await t.tap(find.text('Transfer'));
    await t.pumpAndSettle();
    await t.tap(find.text('Ke orang lain'));
    await t.pumpAndSettle();
    for (final e in {
      'recipient': 'Rani',
      'amount': '25000',
      'fee': '1000',
    }.entries) {
      final field = find.byKey(ValueKey(e.key));
      await t.ensureVisible(field);
      await t.enterText(field, e.value);
    }
    await t.ensureVisible(find.text('Simpan'));
    await t.tap(find.text('Simpan'));
    await t.pumpAndSettle();
    expect(store.submitted?['type'], 'send');
    expect(store.submitted?['recipient'], 'Rani');
    expect(store.submitted?['amount'], 25000);
    expect(store.submitted?['fee'], 1000);
    await t.pumpWidget(const SizedBox());
  });
  testWidgets('Expand wallet cards and restore an archived wallet', (t) async {
    await initializeDateFormatting('id_ID');
    await t.binding.setSurfaceSize(const Size(360, 800));
    final store = DemoStore();
    await t.pumpWidget(MaterialApp(home: Dashboard(source: store)));
    await t.pumpAndSettle();
    final wallets = store.state['wallets'] as List;
    wallets.add({
      ...wallets.first as Json,
      'name': 'Tunai',
      'kind': 'Tunai',
      'id': 'w2',
    });
    wallets.add({
      ...wallets.first as Json,
      'name': 'OVO',
      'id': 'w3',
      'balance': 0,
      'archived': true,
    });
    await t.tap(find.text('Dompet').last);
    await t.pumpAndSettle();
    expect(find.text('Edit'), findsNothing);
    await t.tap(find.text('GoPay'));
    await t.pumpAndSettle();
    expect(find.text('Edit'), findsOneWidget);
    await t.tap(find.text('GoPay'));
    await t.pumpAndSettle();
    await t.tap(find.text('Arsip dompet (1)'));
    await t.pumpAndSettle();
    await t.ensureVisible(find.text('Pulihkan'));
    await t.tap(find.text('Pulihkan'));
    await t.pumpAndSettle();
    expect(store.submitted, {'type': 'restore', 'wallet': 'w3'});
    await t.pumpWidget(const SizedBox());
  });
  testWidgets('Family dashboard and expense entry', (t) async {
    await initializeDateFormatting('id_ID');
    await t.binding.setSurfaceSize(const Size(360, 800));
    final store = DemoStore();
    await t.pumpWidget(MaterialApp(home: Dashboard(source: store)));
    await t.pumpAndSettle();
    expect(find.text('Saldo keluarga'), findsOneWidget);
    await t.tap(find.text('Catet'));
    await t.pumpAndSettle();
    await t.enterText(find.byType(TextFormField).first, 'Nasi');
    await t.enterText(find.byType(TextFormField).last, '20000');
    await t.ensureVisible(find.text('Simpan'));
    await t.tap(find.text('Simpan'));
    await t.pumpAndSettle();
    expect(store.submitted?['amount'], 20000);
    expect(store.submitted?['wallet'], 'w');
    for (final label in [
      'Dompet',
      'Insight',
      'Kalender',
      'Beranda',
      'Titip Bayar',
    ]) {
      await t.tap(find.text(label).last);
      await t.pumpAndSettle();
    }
    expect(find.text('Tambah penitip'), findsOneWidget);
    await t.pumpWidget(const SizedBox());
  });
}
