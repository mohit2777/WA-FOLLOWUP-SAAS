import Link from "next/link";

export default function BillingPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Billing Removed</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          This deployment is managed internally, so Stripe plans and self-serve billing are disabled.
        </p>
      </div>

      <div className="rounded-2xl border bg-card p-6">
        <p className="text-sm text-muted-foreground">
          Create clients from the admin dashboard, configure each workspace from Settings, and handle any commercial terms outside the app.
        </p>
        <div className="mt-4">
          <Link
            href="/admin/customers"
            className="inline-flex rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Go to Clients
          </Link>
        </div>
      </div>
    </div>
  );
}
