"use client";

import { useState } from "react";
import { CopyButton } from "@/components/ui/copy-button";

type Issued = { key: string; rate_limit_per_minute: number; note: string };

export function GetKeyForm() {
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [issued, setIssued] = useState<Issued | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, purpose: purpose || undefined }),
      });
      const body = await response.json();
      if (!body.success) throw new Error(body.error?.message ?? "Could not create a key.");
      setIssued(body.data);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create a key.");
    } finally {
      setBusy(false);
    }
  }

  if (issued) {
    return (
      <div className="rounded-lg border border-primary/40 bg-primary/5 p-5">
        <h2 className="font-heading text-xl font-bold">Your API key</h2>
        <p className="mt-1 text-sm text-muted-foreground">{issued.note}</p>
        <div className="mt-4 flex items-center gap-2">
          <code className="flex-1 overflow-x-auto rounded-md bg-[#0d1117] px-3 py-2 text-sm text-green-300">{issued.key}</code>
          <CopyButton text={issued.key} compact />
        </div>
        <p className="mt-4 text-sm">Limit: {issued.rate_limit_per_minute} requests per minute. Send it as the <code>X-API-Key</code> header.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border border-border/50 bg-card p-5">
      <label className="block text-sm font-medium">
        App or project name
        <input required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" placeholder="e.g. Dhaka delivery app" />
      </label>
      <label className="block text-sm font-medium">
        What will you build? <span className="text-muted-foreground">(optional)</span>
        <input maxLength={300} value={purpose} onChange={(event) => setPurpose(event.target.value)} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" placeholder="Address forms for checkout" />
      </label>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <button disabled={busy} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Creating…" : "Create free key"}</button>
      <p className="text-xs text-muted-foreground">No account or email needed. Keys you stop using can be revoked by the maintainers.</p>
    </form>
  );
}
