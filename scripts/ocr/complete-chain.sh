#!/usr/bin/env bash
# Some government sites omit their intermediate certificate. Fetch it from the
# leaf certificate's AIA "CA Issuers" URL and build a CA bundle that includes it,
# so TLS is still fully verified. Prints the bundle path.
# Usage: scripts/ocr/complete-chain.sh <host>
set -euo pipefail
host="$1"
work=$(mktemp -d)
echo | openssl s_client -servername "$host" -connect "$host:443" 2>/dev/null | openssl x509 > "$work/leaf.pem"
issuer_url=$(openssl x509 -in "$work/leaf.pem" -noout -ext authorityInfoAccess 2>/dev/null | grep -oE 'CA Issuers - URI:[^ ]+' | sed 's/CA Issuers - URI://' | head -1)
bundle="$work/bundle.pem"
cp /etc/ssl/certs/ca-certificates.crt "$bundle"
if [ -n "$issuer_url" ]; then
  curl -fsSL "$issuer_url" -o "$work/issuer.bin"
  if openssl x509 -inform DER -in "$work/issuer.bin" -out "$work/issuer.pem" 2>/dev/null || openssl x509 -in "$work/issuer.bin" -out "$work/issuer.pem"; then
    cat "$work/issuer.pem" >> "$bundle"
  fi
fi
echo "$bundle"
