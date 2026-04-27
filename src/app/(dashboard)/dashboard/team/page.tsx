import Link from "next/link";

export default function TeamPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Client Access</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          This deployment uses a single admin login. Team invitations and self-serve account access are disabled.
        </p>
      </div>

      <div className="rounded-2xl border bg-card p-6">
        <p className="text-sm text-muted-foreground">
          Create, rename, delete, and enter client workspaces from the admin dashboard.
        </p>
        <div className="mt-4">
          <Link
            href="/admin/customers"
            className="inline-flex rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Open Clients
          </Link>
        </div>
      </div>
    </div>
  );
}
