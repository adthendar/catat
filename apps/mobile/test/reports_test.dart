import 'package:catet/main.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'upgrade_test.dart' show PlannerStore;

class ReportStore extends PlannerStore {
  @override
  Future<void> init() async {
    await super.init();
    state['rows'] = [
      {
        'id': 't',
        'by': 'Ibu',
        'wallet': 'w',
        'to': 'b',
        'name': 'GoPay → BCA',
        'category': 'Transfer',
        'amount': -2500,
        'delta': 200000,
        'date': iso(DateTime.now()),
      },
    ];
    state['forecast'].addAll({
      'net': 350000,
      'admin': 2500,
      'projected': 2800,
      'average': 100,
      'flow': [
        for (var i = 1; i <= 6; i++)
          {
            'month': '2026-0$i',
            'income': i * 100,
            'expense': i == 6 ? 2500 : 0,
          },
      ],
    });
  }
}

void main() {
  test('Transfer fee only reduces source wallet', () {
    final row = {'to': 'b', 'amount': -2500, 'delta': 200000};
    expect(walletActivity(row, 'w')['delta'], -202500);
    expect(walletActivity(row, 'b')['delta'], 200000);
    expect(row['amount'], -2500);
  });
  testWidgets('History sheet, selected month and asset totals', (t) async {
    await initializeDateFormatting('id_ID');
    await t.binding.setSurfaceSize(const Size(360, 800));
    await t.pumpWidget(
      MaterialApp(
        theme: nightTheme(0),
        home: Dashboard(source: ReportStore()),
      ),
    );
    await t.pumpAndSettle();
    Future<void> tap(String s) async {
      final target = find.text(s).last;
      await t.tap(target);
      await t.pumpAndSettle();
    }

    await tap('Dompet');
    await tap('GoPay');
    await t.ensureVisible(find.text('Riwayat'));
    await tap('Riwayat');
    expect(find.byType(BottomSheet), findsOneWidget);
    expect(find.text('−Rp202.500'), findsOneWidget);
    expect(find.text('Termasuk admin Rp2.500'), findsOneWidget);
    await t.tap(find.byTooltip('Tutup'));
    await t.pumpAndSettle();
    await tap('Insight');
    await t.dragUntilVisible(
      find.text('Jan'),
      find.byType(ListView).first,
      const Offset(0, -160),
    );
    await t.pumpAndSettle();
    await tap('Jan');
    expect(find.text('Januari 2026'), findsOneWidget);
    await t.dragUntilVisible(
      find.text('Aset bersih tercatat'),
      find.byType(ListView).first,
      const Offset(0, -160),
    );
    await t.pumpAndSettle();
    await tap('Aset bersih tercatat');
    expect(find.text('Saldo seluruh dompet'), findsOneWidget);
    await t.pumpWidget(const SizedBox());
  });
}
