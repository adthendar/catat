import 'package:catet/main.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:material_ui/material_ui.dart';

import 'upgrade_test.dart' show PlannerStore;

double contrast(Color a, Color b) {
  final values = [a.computeLuminance(), b.computeLuminance()]..sort();
  return (values.last + .05) / (values.first + .05);
}

void main() {
  testWidgets('Dark shortcuts and validation remain visible in the sheet', (
    t,
  ) async {
    await initializeDateFormatting('id_ID');
    await t.binding.setSurfaceSize(const Size(360, 800));
    final theme = nightTheme(0);
    await t.pumpWidget(
      MaterialApp(
        theme: theme,
        home: Dashboard(source: PlannerStore()),
      ),
    );
    await t.pumpAndSettle();
    for (final label in [
      'Kilat',
      'Riwayat',
      'Budget',
      'Tagihan',
      'Utang',
      'Dikte',
      'Struk',
      'Notifikasi',
      'Favorit',
    ]) {
      final button = find.widgetWithText(FilledButton, label);
      expect(t.getSize(button).height, greaterThanOrEqualTo(48));
      final style = t.widget<FilledButton>(button).style!;
      expect(
        contrast(
          style.foregroundColor!.resolve({})!,
          style.backgroundColor!.resolve({})!,
        ),
        greaterThanOrEqualTo(4.5),
      );
    }
    await t.ensureVisible(find.text('Kilat'));
    await t.tap(find.text('Kilat'));
    await t.pumpAndSettle();
    await t.tap(find.text('Simpan'));
    await t.pumpAndSettle();
    expect(
      find.descendant(
        of: find.byType(BottomSheet),
        matching: find.textContaining('Periksa'),
      ),
      findsOneWidget,
    );
    await t.pumpWidget(const SizedBox());
  });

  testWidgets(
    'Dark wallet clips its edges and uses the themed detail surface',
    (t) async {
      await initializeDateFormatting('id_ID');
      await t.binding.setSurfaceSize(const Size(360, 800));
      final theme = nightTheme(2);
      await t.pumpWidget(
        MaterialApp(
          theme: theme,
          home: Dashboard(source: PlannerStore()),
        ),
      );
      await t.pumpAndSettle();
      await t.tap(find.text('Dompet').last);
      await t.pumpAndSettle();
      expect(
        t.widget<NavigationBar>(find.byType(NavigationBar)).selectedIndex,
        3,
      );
      await t.tap(find.text('GoPay').first);
      await t.pumpAndSettle();
      final panels = t.widgetList<Container>(
        find.descendant(
          of: find.byType(MoneyTile),
          matching: find.byType(Container),
        ),
      );
      expect(panels.first.clipBehavior, Clip.antiAlias);
      expect(
        (panels.first.decoration! as BoxDecoration).borderRadius,
        BorderRadius.circular(22),
      );
      expect(
        panels.any(
          (c) =>
              c.decoration is BoxDecoration &&
              (c.decoration! as BoxDecoration).color ==
                  theme.colorScheme.surface,
        ),
        isTrue,
      );
      expect(
        contrast(theme.colorScheme.surface, theme.colorScheme.onSurface),
        greaterThanOrEqualTo(4.5),
      );
      await t.pumpWidget(const SizedBox());
    },
  );
}
