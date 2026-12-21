# BDApi4All PHP client

```php
$client = new \BdApi4All\Client();
$prices = $client->get('/commodity-prices', ['item' => 'rice-coarse']);
foreach ($client->paginate('/post-offices', ['district' => 'Dhaka']) as $office) { echo $office['postcode']; }
```

Works with plain PHP 8.1+ (no Guzzle needed) and inside Laravel.
