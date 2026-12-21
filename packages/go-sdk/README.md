# BDApi4All Go client

```go
client := bdapi4all.New(bdapi4all.Options{}) // or Options{APIKey: "..."}
var rivers []map[string]any
meta, err := client.Get(ctx, "/river-registry", url.Values{"districts": {"Sylhet"}}, &rivers)
```

Retries 429 and 5xx responses (honouring Retry-After), returns `*bdapi4all.Error`
for API errors, and `Paginate` walks every page of a list endpoint.
