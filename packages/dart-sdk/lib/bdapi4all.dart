/// Client for BDApi4All, the free Bangladesh REST API.
///
/// ```dart
/// final client = BdApiClient();
/// final divisions = await client.get('/divisions');
/// await for (final upazila in client.paginate('/upazilas', {'district_id': '47'})) { ... }
/// ```
library bdapi4all;

import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

class BdApiException implements Exception {
  BdApiException(this.status, this.code, this.message);
  final int status;
  final String? code;
  final String message;
  @override
  String toString() => 'BdApiException($status, $code): $message';
}

class BdApiResponse {
  BdApiResponse(this.data, this.meta);
  final dynamic data;
  final Map<String, dynamic>? meta;
}

class BdApiClient {
  BdApiClient({this.baseUrl = 'https://bdapi4all.vercel.app/api/v1', this.apiKey, http.Client? httpClient, this.retries = 3})
      : _http = httpClient ?? http.Client();

  final String baseUrl;
  final String? apiKey;
  final int retries;
  final http.Client _http;

  /// Returns the response's `data`.
  Future<dynamic> get(String path, [Map<String, String>? query]) async => (await getWithMeta(path, query)).data;

  /// Returns `data` and `meta` (pagination, sources).
  Future<BdApiResponse> getWithMeta(String path, [Map<String, String>? query]) async {
    final uri = Uri.parse('$baseUrl$path').replace(queryParameters: query);
    for (var attempt = 0;; attempt++) {
      final response = await _http.get(uri, headers: {
        'Accept': 'application/json',
        if (apiKey != null) 'X-API-Key': apiKey!,
      });
      if ((response.statusCode == 429 || response.statusCode >= 500) && attempt < retries) {
        final retryAfter = int.tryParse(response.headers['retry-after'] ?? '');
        await Future<void>.delayed(Duration(seconds: retryAfter ?? (1 << attempt)));
        continue;
      }
      final body = jsonDecode(utf8.decode(response.bodyBytes)) as Map<String, dynamic>;
      if (body['success'] != true) {
        final error = (body['error'] as Map<String, dynamic>?) ?? {};
        throw BdApiException(response.statusCode, error['code'] as String?, (error['message'] as String?) ?? 'Request failed');
      }
      return BdApiResponse(body['data'], body['meta'] as Map<String, dynamic>?);
    }
  }

  /// Streams every item of a paginated list endpoint.
  Stream<Map<String, dynamic>> paginate(String path, [Map<String, String>? query]) async* {
    for (var page = 1; page <= 1000; page++) {
      final result = await getWithMeta(path, {...?query, 'page': '$page', 'limit': '100'});
      final items = (result.data as List).cast<Map<String, dynamic>>();
      for (final item in items) {
        yield item;
      }
      final totalPages = (result.meta?['pagination']?['total_pages'] as num?)?.toInt() ?? 0;
      if (items.isEmpty || page >= totalPages) return;
    }
  }

  void close() => _http.close();
}
