import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import 'package:http/io_client.dart';
import 'package:http_parser/http_parser.dart';
import 'package:mime/mime.dart';

import 'models.dart';

/// Where the board lives. A test build can point somewhere else: --dart-define=BASE=http://10.0.2.2:8787
const boardUrl = String.fromEnvironment('BASE', defaultValue: 'https://board.thesparklight.com');

/// The server's error code ('late', 'forbidden'…), or 'offline', or 'server_error'.
class ApiError implements Exception {
  const ApiError(this.code);
  final String code;
  @override
  String toString() => 'ApiError($code)';
}

String codeOf(Object e) => e is ApiError ? e.code : 'server_error';

/// The same API as the web app, with the session cookie kept by hand.
class Api {
  Api({http.Client? client, this.base = boardUrl}) : _http = client ?? IOClient(HttpClient()..connectionTimeout = const Duration(seconds: 12));

  static const agent = 'Mozilla/5.0 (Linux; Android) SparkBoard/1.0';

  final String base;
  final http.Client _http;

  /// `sb_session=…`, or null when nobody is signed in.
  String? cookie;

  /// Called when the server no longer knows the session.
  void Function() onSignedOut = () {};

  Map<String, String> get _headers => {'user-agent': agent, 'cookie': ?cookie};

  Future<Json> call(String path, {String? method, Object? body}) {
    final req = http.Request(method ?? (body == null ? 'GET' : 'POST'), Uri.parse('$base/api$path'));
    req.headers.addAll(_headers);
    if (body != null) {
      req.headers['content-type'] = 'application/json';
      req.body = jsonEncode(body);
    }
    return _send(req, const Duration(seconds: 20));
  }

  Future<Json> upload(String path, String file, {required String name, String method = 'POST', Map<String, String> fields = const {}}) async {
    final req = http.MultipartRequest(method, Uri.parse('$base/api$path'));
    req.headers.addAll(_headers);
    req.fields.addAll(fields);
    final type = lookupMimeType(name) ?? lookupMimeType(file) ?? 'application/octet-stream';
    req.files.add(await http.MultipartFile.fromPath('file', file, filename: name, contentType: MediaType.parse(type)));
    return _send(req, const Duration(minutes: 5));
  }

  /// A photo or an attachment, by the address the API gave ('/api/files/…').
  Future<List<int>> bytes(String url) async {
    try {
      final res = await _http.get(Uri.parse('$base$url'), headers: _headers).timeout(const Duration(minutes: 2));
      if (res.statusCode == 200) return res.bodyBytes;
    } catch (_) {
      throw const ApiError('offline');
    }
    throw const ApiError('not_found');
  }

  Future<Json> _send(http.BaseRequest req, Duration wait) async {
    final http.Response res;
    try {
      res = await http.Response.fromStream(await _http.send(req).timeout(wait));
    } catch (_) {
      throw const ApiError('offline');
    }
    Object? json;
    try {
      json = jsonDecode(utf8.decode(res.bodyBytes));
    } catch (_) {}
    final session = RegExp('sb_session=[^;,]+').firstMatch(res.headers['set-cookie'] ?? '')?.group(0);
    if (session != null) cookie = session;
    if (res.statusCode < 400 && json is Json) return json;
    final code = json is Json ? json['error'] as String? : null;
    if (code == 'unauthorized') onSignedOut();
    throw ApiError(code ?? 'server_error');
  }
}
