<?php

namespace App\Http\Controllers;

use BdApi4All\Client;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;

/**
 * Laravel endpoints that proxy (and cache) BDApi4All lists for an address form.
 * Routes:
 *   Route::get('/address/divisions', [AddressController::class, 'divisions']);
 *   Route::get('/address/districts/{division}', [AddressController::class, 'districts']);
 *   Route::get('/address/upazilas/{district}', [AddressController::class, 'upazilas']);
 *   Route::get('/address/postcode/{code}', [AddressController::class, 'postcode']);
 */
class AddressController extends Controller
{
    public function __construct(private Client $client = new Client())
    {
    }

    private function cached(string $key, callable $load): JsonResponse
    {
        return response()->json(Cache::remember("bdapi:$key", now()->addDay(), $load));
    }

    public function divisions(): JsonResponse
    {
        return $this->cached('divisions', fn () => $this->client->get('/divisions', ['limit' => 100]));
    }

    public function districts(int $division): JsonResponse
    {
        return $this->cached("districts:$division", fn () => $this->client->get('/districts', ['division_id' => $division, 'limit' => 100]));
    }

    public function upazilas(int $district): JsonResponse
    {
        return $this->cached("upazilas:$district", fn () => $this->client->get('/upazilas', ['district_id' => $district, 'limit' => 100]));
    }

    public function postcode(string $code): JsonResponse
    {
        abort_unless(preg_match('/^\d{4}$/', $code), 422, 'Postcodes have 4 digits.');
        return $this->cached("postcode:$code", fn () => $this->client->get('/post-offices', ['postcode' => $code]));
    }
}
