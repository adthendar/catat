import 'dart:convert';

import 'package:cryptography/cryptography.dart';

import 'dart:math';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:sqflite/sqflite.dart';

typedef Json = Map<String, dynamic>;
const base = String.fromEnvironment(
  'API_URL',
  defaultValue: 'http://127.0.0.1:54801',
);
String uuid() {
  final random = Random.secure();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replaceAllMapped(
    RegExp('[xy]'),
    (m) => (m[0] == 'x' ? random.nextInt(16) : 8 + random.nextInt(4))
        .toRadixString(16),
  );
}

class Rejected implements Exception {
  final String reason;
  Rejected(this.reason);
  @override
  String toString() => reason;
}

class Store {
  final vault = const FlutterSecureStorage();
  String? token;
  late Database db;
  Json? me;
  String sid = '';
  Json state = {'wallets': [], 'plans': [], 'rows': []};
  List<Json> pending = [];
  Future<Json> api(String path, [Json? data]) async {
    final uri = Uri.parse('$base/$path');
    final headers = {
      'x-client': 'mobile',
      if (data == null &&
          path == 'space/$sid' &&
          state['version'] != null &&
          state['forecast'] != null)
        'x-catet-version': "${state['version']}@${state['forecast']['today']}",
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
    final res =
        await (data == null
                ? http.get(uri, headers: headers)
                : http.post(uri, headers: headers, body: jsonEncode(data)))
            .timeout(const Duration(seconds: 8));
    final json = jsonDecode(utf8.decode(res.bodyBytes)) as Json;
    if (res.statusCode == 403 && path == 'space/$sid' && data == null) {
      await db.delete('cache', where: 'id=?', whereArgs: [sid]);
      state = {'wallets': [], 'plans': [], 'rows': []};
      await profile();
      await select(me!['spaces'][0]['id']);
      throw Rejected("Akses ruang sudah dicabut");
    }
    if (res.statusCode >= 400) {
      throw Rejected(
        res.statusCode == 401 ? 'Login diperlukan' : json['message'].toString(),
      );
    }
    return json;
  }

  final cipher = AesGcm.with256bits();
  late SecretKey localKey;
  Future<String> seal(String value, String label) async {
    final box = await cipher.encrypt(
      utf8.encode(value),
      secretKey: localKey,
      aad: utf8.encode(label),
    );
    return 'v1:${base64Encode(box.concatenation())}';
  }

  Future<String> reveal(String value, String label) async {
    final box = SecretBox.fromConcatenation(
      base64Decode(value.substring(3)),
      nonceLength: 12,
      macLength: 16,
    );
    return utf8.decode(
      await cipher.decrypt(box, secretKey: localKey, aad: utf8.encode(label)),
    );
  }

  Future<void> init() async {
    final existing = await vault.read(key: 'local-key');
    if (existing == null) {
      localKey = await cipher.newSecretKey();
      await vault.write(
        key: 'local-key',
        value: base64Encode(await localKey.extractBytes()),
      );
    } else {
      localKey = SecretKey(base64Decode(existing));
    }
    db = await openDatabase(
      'catet.db',
      version: 2,
      onConfigure: (db) async {
        await db.rawQuery("PRAGMA secure_delete=ON");
      },
      onUpgrade: (db, old, next) async {
        for (final table in ['cache', 'queue']) {
          for (final row in await db.query(table)) {
            final id = row['id'];
            final body = await seal(
              row['body'] as String,
              table == 'cache' ? 'cache:$id' : 'queue:${row['space']}:$id',
            );
            await db.update(
              table,
              {'body': body},
              where: 'id=?',
              whereArgs: [id],
            );
          }
        }
      },
      onCreate: (d, v) async {
        await d.execute(
          'CREATE TABLE cache (id TEXT PRIMARY KEY, body TEXT NOT NULL)',
        );
        await d.execute(
          'CREATE TABLE queue (id TEXT PRIMARY KEY, space TEXT NOT NULL, body TEXT NOT NULL)',
        );
      },
    );
    token = await vault.read(key: 'session');
    if (token != null) {
      me = await cached('me');
      if (me != null) await select(me!['spaces'][0]['id']);
    }
  }

  Future<Json?> cached(String k) async {
    final rows = await db.query('cache', where: 'id=?', whereArgs: [k]);
    return rows.isEmpty
        ? null
        : jsonDecode(await reveal(rows.first['body'] as String, 'cache:$k'));
  }

  Future<void> cache(String k, Json value) async {
    await db.insert('cache', {
      'id': k,
      'body': await seal(jsonEncode(value), 'cache:$k'),
    }, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  Future<void> login(Json body, bool register) async {
    final auth = await api(register ? 'auth/register' : 'auth/login', body);
    token = auth['token'];

    final old = await cached('me');
    final fresh = await api('me');
    if (old != null && old['id'] != fresh['id']) {
      if ((await db.query('queue', limit: 1)).isNotEmpty) {
        await vault.delete(key: 'session');
        token = null;
        throw Rejected('Masuk ke akun sebelumnya untuk menyinkronkan antrean');
      }
      await db.delete('cache');
    }
    await vault.write(key: 'session', value: token);
    me = fresh;
    await cache('me', me!);
    await select(me!['spaces'][0]['id']);
  }

  Future<void> profile() async {
    me = await api('me');
    await cache('me', me!);
  }

  Future<void> select(String id) async {
    sid = id;
    state = await cached(id) ?? {'wallets': [], 'plans': [], 'rows': []};
    await queued();
  }

  Future<void> queued() async {
    final encrypted = await db.query(
      'queue',
      where: 'space=?',
      whereArgs: [sid],
      orderBy: 'rowid',
    );
    pending = [
      for (final r in encrypted)
        {
          ...r,
          'body': await reveal(r['body'] as String, 'queue:$sid:${r['id']}'),
        },
    ];
  }

  Future<void> enqueue(Json c) async {
    final id = uuid();
    await db.insert('queue', {
      'id': id,
      'space': sid,
      'body': await seal(jsonEncode(c), 'queue:$sid:$id'),
    });
    await queued();
  }

  Future<void> sync() async {
    if (pending.isNotEmpty) {
      final checked = await api('space/$sid');
      if (checked['unchanged'] != true) state = checked;
    }
    for (final row in [...pending]) {
      await api('space/$sid', {
        'requestId': row['id'],
        'c': jsonDecode(row['body']),
      });
      await db.delete('queue', where: 'id=?', whereArgs: [row['id']]);
      await queued();
    }
    await queued();
    final next = await api('space/$sid');
    if (next['unchanged'] == true) return;
    state = next;
    await cache(sid, state);
  }

  Future<void> logout() async {
    if ((await db.query('queue', limit: 1)).isNotEmpty) {
      throw Rejected('Sinkronkan antrean semua ruang dahulu');
    }
    try {
      await api('auth/logout', {});
    } on Rejected catch (e) {
      if (e.reason != 'Login diperlukan') rethrow;
    }
    await vault.delete(key: 'session');
    await db.delete('cache');
    me = null;
    token = null;
    sid = '';
  }
}
