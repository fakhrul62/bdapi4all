import { GetKeyForm } from "@/components/developer/get-key-form";

export const metadata = { title: "Get a free API key", description: "Create a free BDApi4All API key for a higher rate limit." };

export default function GetKeyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-heading text-4xl font-extrabold tracking-tight">Get a free API key</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        You do not need a key: anonymous use allows 100 requests per minute. A key raises that to 300 and lets you see your usage at{" "}
        <code>GET /api/v1/keys/me</code>. Cached responses never count against your limit.
      </p>
      <div className="mt-8"><GetKeyForm /></div>
    </div>
  );
}
