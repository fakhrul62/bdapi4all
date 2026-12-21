<?php

declare(strict_types=1);

namespace BdApi4All;

/**
 * Minimal BDApi4All client (no dependencies).
 *
 *   $client = new \BdApi4All\Client(apiKey: getenv('BDAPI_API_KEY') ?: null);
 *   $districts = $client->get('/districts', ['division_id' => 6]);
 *   foreach ($client->paginate('/upazilas', ['district_id' => 47]) as $upazila) { ... }
 */
final class Client
{
    public ?array $lastMeta = null;

    public function __construct(
        private string $baseUrl = 'https://bdapi4all.vercel.app/api/v1',
        private ?string $apiKey = null,
        private int $timeout = 15,
        private int $retries = 3,
    ) {
        $this->baseUrl = rtrim($baseUrl, '/');
    }

    /** Returns the "data" field; "meta" is kept in $lastMeta. */
    public function get(string $path, array $query = []): mixed
    {
        $url = $this->baseUrl . $path . ($query ? '?' . http_build_query($query) : '');
        $headers = ['Accept: application/json'];
        if ($this->apiKey) {
            $headers[] = 'X-API-Key: ' . $this->apiKey;
        }
        for ($attempt = 0; ; $attempt++) {
            $context = stream_context_create(['http' => ['method' => 'GET', 'header' => implode("\r\n", $headers), 'timeout' => $this->timeout, 'ignore_errors' => true]]);
            $body = @file_get_contents($url, false, $context);
            $status = isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m) ? (int) $m[1] : 0;
            if (($status === 429 || $status >= 500 || $body === false) && $attempt < $this->retries) {
                $wait = 2 ** $attempt;
                foreach ($http_response_header ?? [] as $line) {
                    if (stripos($line, 'Retry-After:') === 0) {
                        $wait = (int) trim(substr($line, 12));
                    }
                }
                sleep(max(1, $wait));
                continue;
            }
            $payload = json_decode((string) $body, true);
            if (!is_array($payload) || empty($payload['success'])) {
                $error = $payload['error'] ?? ['code' => 'HTTP_' . $status, 'message' => 'Request failed'];
                throw new ApiException($error['message'] ?? 'Request failed', $status, $error['code'] ?? null);
            }
            $this->lastMeta = $payload['meta'] ?? null;
            return $payload['data'];
        }
    }

    /** Yields every item of a paginated list. */
    public function paginate(string $path, array $query = []): \Generator
    {
        for ($page = 1; $page <= 1000; $page++) {
            $items = $this->get($path, $query + ['page' => $page, 'limit' => 100]);
            yield from $items;
            $pages = $this->lastMeta['pagination']['total_pages'] ?? 0;
            if (!$items || $page >= $pages) {
                return;
            }
        }
    }
}

final class ApiException extends \RuntimeException
{
    public function __construct(string $message, public readonly int $status, public readonly ?string $apiCode)
    {
        parent::__construct($message, $status);
    }
}
