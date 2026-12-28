import 'package:catet/main.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'upgrade_test.dart' show PlannerStore;

void main() {
  testWidgets(
    'Night dashboard, score, Wrapped and local questions on small screen',
    (t) async {
      await initializeDateFormatting('id_ID');
      await t.binding.setSurfaceSize(const Size(360, 800));
      final store = PlannerStore();
      await t.pumpWidget(
        MaterialApp(
          theme: nightTheme(1),
          home: Dashboard(source: store),
        ),
      );
      await t.pumpAndSettle();
      expect(find.byTooltip('Tampilan'), findsOneWidget);
      for (final label in ['Kesehatan', 'Catet Wrapped', 'Tanya Ciko']) {
        final item = find.text(label);
        await t.dragUntilVisible(
          item,
          find.byType(ListView).first,
          const Offset(0, -180),
        );
        await t.pumpAndSettle();
        await t.tap(item);
        await t.pumpAndSettle();
        expect(find.byType(BottomSheet), findsOneWidget);
        if (label == 'Kesehatan') {
          expect(find.text('Data belum cukup'), findsOneWidget);
        }
        if (label == 'Tanya Ciko') {
          await t.enterText(find.byType(TextField), 'jatah aman');
          await t.pumpAndSettle();
          expect(find.text('Rp50.000 per hari'), findsOneWidget);
        }
        Navigator.of(t.element(find.byType(BottomSheet))).pop();
        await t.pumpAndSettle();
      }
      await t.tap(find.text('Beranda').last);
      await t.pumpAndSettle();
      await t.dragUntilVisible(
        find.text('Rumah'),
        find.byType(ListView).first,
        const Offset(0, 200),
      );
      await t.pumpAndSettle();
      await t.tap(find.text('Rumah').first);
      await t.pumpAndSettle();
      expect(find.text('Uang bebas keluarga'), findsOneWidget);
      await t.pumpWidget(const SizedBox());
    },
  );
}
