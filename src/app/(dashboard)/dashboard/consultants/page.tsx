"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Loader2, Plus, RefreshCw, UserCheck } from "lucide-react";
import { toast } from "sonner";

import { readJsonResponse } from "@/lib/http";

type Consultant = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  title: string | null;
  isActive: boolean;
  _count: {
    assignedLeads: number;
    bookings: number;
  };
};

export default function ConsultantsPage() {
  const [consultants, setConsultants] = useState<Consultant[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    title: "",
    phone: "",
    email: "",
  });

  const loadConsultants = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/consultants", { cache: "no-store" });
      const data = await readJsonResponse<{ consultants: Consultant[] }>(
        response,
        "Failed to load consultants"
      );
      setConsultants(Array.isArray(data.consultants) ? data.consultants : []);
    } catch (loadError) {
      setConsultants([]);
      setError(
        loadError instanceof Error ? loadError.message : "Failed to load consultants"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConsultants();
  }, [loadConsultants]);

  async function createConsultant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim()) {
      toast.error("Consultant name is required");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/consultants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      await readJsonResponse(response, "Failed to create consultant");
      toast.success("Consultant created");
      setForm({ name: "", title: "", phone: "", email: "" });
      await loadConsultants();
    } catch (saveError) {
      toast.error(
        saveError instanceof Error
          ? saveError.message
          : "Failed to create consultant"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Consultants</h1>
          <p className="text-sm text-muted-foreground">
            Create the human advisors that can be assigned to qualified leads.
          </p>
        </div>
        <button
          onClick={() => void loadConsultants()}
          className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <form
        onSubmit={(event) => void createConsultant(event)}
        className="grid gap-3 rounded-2xl border bg-card p-5 md:grid-cols-[1fr_1fr_1fr_1fr_auto]"
      >
        <Field
          label="Name"
          value={form.name}
          onChange={(name) => setForm((current) => ({ ...current, name }))}
          required
        />
        <Field
          label="Role"
          value={form.title}
          onChange={(title) => setForm((current) => ({ ...current, title }))}
        />
        <Field
          label="Phone"
          value={form.phone}
          onChange={(phone) => setForm((current) => ({ ...current, phone }))}
        />
        <Field
          label="Email"
          value={form.email}
          onChange={(email) => setForm((current) => ({ ...current, email }))}
        />
        <button
          type="submit"
          disabled={saving}
          className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          Add
        </button>
      </form>

      <div className="rounded-2xl border bg-card">
        {loading ? (
          <div className="p-8 text-center text-muted-foreground">Loading...</div>
        ) : error ? (
          <div className="p-8 text-center text-muted-foreground">{error}</div>
        ) : consultants.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            No consultants yet
          </div>
        ) : (
          <div className="divide-y">
            {consultants.map((consultant) => (
              <div
                key={consultant.id}
                className="flex flex-wrap items-center justify-between gap-4 p-5"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-medium">{consultant.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {[consultant.title, consultant.phone, consultant.email]
                        .filter(Boolean)
                        .join(" · ") || "No contact details"}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 text-xs text-muted-foreground">
                  <span className="rounded-full bg-muted px-2.5 py-1">
                    {consultant._count.assignedLeads} leads
                  </span>
                  <span className="rounded-full bg-muted px-2.5 py-1">
                    {consultant._count.bookings} bookings
                  </span>
                  <span className="rounded-full bg-muted px-2.5 py-1">
                    {consultant.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        className="mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
      />
    </label>
  );
}
