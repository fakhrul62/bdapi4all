// Package bdapi4all is a small client for the BDApi4All Bangladesh REST API.
//
//	client := bdapi4all.New(bdapi4all.Options{APIKey: os.Getenv("BDAPI_API_KEY")})
//	var districts []map[string]any
//	meta, err := client.Get(ctx, "/districts", url.Values{"division_id": {"6"}}, &districts)
package bdapi4all

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

const DefaultBaseURL = "https://bdapi4all.vercel.app/api/v1"

// Options configures a Client. Zero values use sensible defaults.
type Options struct {
	BaseURL    string
	APIKey     string // optional; sent as X-API-Key
	HTTPClient *http.Client
	Retries    int // retries on 429 and 5xx (default 3)
}

// Client calls the API. It is safe for concurrent use.
type Client struct {
	base    string
	key     string
	http    *http.Client
	retries int
}

// Error is returned when the API answers with success=false.
type Error struct {
	Status  int
	Code    string `json:"code"`
	Message string `json:"message"`
	Docs    string `json:"docs"`
}

func (e *Error) Error() string { return fmt.Sprintf("bdapi4all: %d %s: %s", e.Status, e.Code, e.Message) }

// New returns a Client.
func New(options Options) *Client {
	c := &Client{base: strings.TrimRight(options.BaseURL, "/"), key: options.APIKey, http: options.HTTPClient, retries: options.Retries}
	if c.base == "" {
		c.base = DefaultBaseURL
	}
	if c.http == nil {
		c.http = &http.Client{Timeout: 15 * time.Second}
	}
	if c.retries == 0 {
		c.retries = 3
	}
	return c
}

type envelope struct {
	Success bool            `json:"success"`
	Data    json.RawMessage `json:"data"`
	Meta    map[string]any  `json:"meta"`
	Error   *Error          `json:"error"`
}

// Get requests path (for example "/districts") and decodes "data" into out.
// It returns the response "meta" (pagination, sources).
func (c *Client) Get(ctx context.Context, path string, query url.Values, out any) (map[string]any, error) {
	target := c.base + path
	if len(query) > 0 {
		target += "?" + query.Encode()
	}
	var lastErr error
	for attempt := 0; attempt <= c.retries; attempt++ {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("Accept", "application/json")
		if c.key != "" {
			req.Header.Set("X-API-Key", c.key)
		}
		res, err := c.http.Do(req)
		if err != nil {
			lastErr = err
		} else {
			var body envelope
			decodeErr := json.NewDecoder(res.Body).Decode(&body)
			res.Body.Close()
			if res.StatusCode == http.StatusTooManyRequests || res.StatusCode >= 500 {
				lastErr = fmt.Errorf("bdapi4all: HTTP %d", res.StatusCode)
				wait := time.Duration(1<<attempt) * 500 * time.Millisecond
				if seconds, convErr := strconv.Atoi(res.Header.Get("Retry-After")); convErr == nil {
					wait = time.Duration(seconds) * time.Second
				}
				select {
				case <-ctx.Done():
					return nil, ctx.Err()
				case <-time.After(wait):
				}
				continue
			}
			if decodeErr != nil {
				return nil, decodeErr
			}
			if !body.Success {
				apiErr := body.Error
				if apiErr == nil {
					apiErr = &Error{}
				}
				apiErr.Status = res.StatusCode
				return nil, apiErr
			}
			if out != nil {
				if err := json.Unmarshal(body.Data, out); err != nil {
					return nil, err
				}
			}
			return body.Meta, nil
		}
	}
	return nil, lastErr
}

// Paginate calls fn for every page of a list endpoint until fn returns false or pages run out.
func (c *Client) Paginate(ctx context.Context, path string, query url.Values, fn func(page []map[string]any) bool) error {
	if query == nil {
		query = url.Values{}
	}
	query.Set("limit", "100")
	for page := 1; page <= 1000; page++ {
		query.Set("page", strconv.Itoa(page))
		var items []map[string]any
		meta, err := c.Get(ctx, path, query, &items)
		if err != nil {
			return err
		}
		if len(items) == 0 || !fn(items) {
			return nil
		}
		pagination, _ := meta["pagination"].(map[string]any)
		if total, ok := pagination["total_pages"].(float64); !ok || float64(page) >= total {
			return nil
		}
	}
	return nil
}
