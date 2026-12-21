# Laravel address form

1. Require the PHP SDK (`packages/php-sdk`, namespace `BdApi4All\`).
2. Copy `AddressController.php` into `app/Http/Controllers` and add the routes shown in its docblock.
3. Call those routes from your form's selects. Responses are cached for a day with Laravel's cache.
