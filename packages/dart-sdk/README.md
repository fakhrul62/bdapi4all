# BDApi4All for Dart and Flutter

```dart
final client = BdApiClient();
final today = await client.get('/bn/calendar');
final prices = await client.get('/commodity-prices', {'item': 'onion-local'});
```

Retries 429/5xx (honouring Retry-After), throws `BdApiException` for API errors, and
`paginate` streams every item of list endpoints.
