import 'package:catet/main.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'navigation_test.dart' show DemoStore;

void main() {
  test('Multi-item drafts ignore quantities and refuse ambiguous balances', () {
    expect(quickAmount('Bakso 15rb, es teh 5rb'), 20000);
    expect(quickAmount('2 kopi Rp15.000'), 15000);
    expect(quickAmount('gaji 2,5jt'), 2500000);
    expect(quickAmount('Rp5.000 saldo Rp30.000'), 0);
    expect(quickAmount('15rb dan 5000'), 0);
  });
  test('Rupiah only accepts exact bounded arithmetic', () {
    expect(calculateCash('10', '3', '÷'), isNull);
    expect(calculateCash('10', '0', '÷'), isNull);
    expect(calculateCash('999999999999', '999999999999', '×'), isNull);
    expect(calculateCash('30000', '3', '÷'), 10000);
    expect(calculateCash('12000', '3000', '−'), 9000);
  });
  testWidgets('Leap month, two flows, due reminder and month switch', (
    t,
  ) async {
    await initializeDateFormatting('id_ID');
    DateTime? picked;
    await t.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: CashCalendar(
              date: DateTime(2028, 2, 29),
              rows: const [
                {'date': '2028-02-29', 'amount': 50000},
                {'date': '2028-02-29', 'amount': -50000},
              ],
              due: const [
                {'name': 'Listrik', 'due': '2028-02-29'},
              ],
              pick: (d) => picked = d,
            ),
          ),
        ),
      ),
    );
    expect(find.text('Listrik'), findsOneWidget);
    expect(find.text('1 hari tercatat · 1 hari belanja'), findsOneWidget);
    expect(
      find.bySemanticsLabel(
        RegExp('29, keluar Rp50.000, masuk Rp50.000, jatuh tempo'),
      ),
      findsOneWidget,
    );
    await t.tap(find.byTooltip('Bulan depan'));
    expect(picked, DateTime(2028, 3));
  });
  testWidgets('Calculated amount is shown before submit', (t) async {
    await initializeDateFormatting('id_ID');
    final store = DemoStore();
    await t.pumpWidget(MaterialApp(home: Dashboard(source: store)));
    await t.pumpAndSettle();
    await t.tap(find.text('Catet'));
    await t.pumpAndSettle();
    await t.enterText(find.byType(TextFormField).first, 'Bakso');
    await t.enterText(find.byType(TextFormField).last, '15000');
    final calc = find.byTooltip('Hitung nominal').last;
    await t.ensureVisible(calc);
    await t.tap(calc);
    await t.pumpAndSettle();
    await t.enterText(find.byType(TextFormField).last, '5000');
    await t.pumpAndSettle();
    await t.tap(find.text('Pakai hasil'));
    await t.pumpAndSettle();
    expect(find.text('20.000'), findsOneWidget);
    await t.ensureVisible(find.text('Simpan'));
    await t.tap(find.text('Simpan'));
    await t.pumpAndSettle();
    expect(store.submitted?['amount'], 20000);
    await t.pumpWidget(const SizedBox());
  });
}
