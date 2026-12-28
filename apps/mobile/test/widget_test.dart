import 'package:flutter_test/flutter_test.dart';
import 'package:catet/main.dart';
import 'package:catet/store.dart';

void main() {
  test('rupiah and dates', () {
    expect(rp(1500000), 'Rp1.500.000');
    expect(iso(DateTime(2026, 12, 28)), '2026-12-28');
  });
  test('request IDs are UUID v4', () {
    final ids = List.generate(100, (_) => uuid());
    expect(ids.toSet().length, 100);
    expect(
      ids.first,
      matches(
        RegExp(
          r'^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$',
        ),
      ),
    );
  });
}
