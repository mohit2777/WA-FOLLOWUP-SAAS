"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Copy, KeyRound, Loader2, RefreshCw, Shield, Trash2 } from "lucide-react";

type MemberRole = "MEMBER" | "ADMIN";

type WorkspaceAccessMember = {
  id: string;
  role: MemberRole | "OWNER";
  createdAt: string;
  user: {
    id: string;
    name: string | null;
    email: string;
    loginId: string | null;
    isSuperAdmin: boolean;
    hasPassword: boolean;
    password: string | null;
  };
};

type MemberDraft = {
  name: string;
  email: string;
  loginId: string;
  role: MemberRole;
  password: string;
};

type CreateAccountForm = {
  name: string;
  email: string;
  loginId: string;
  password: string;
  role: MemberRole;
};

const EMPTY_FORM: CreateAccountForm = {
  name: "",
  email: "",
  loginId: "",
  password: "",
  role: "MEMBER",
};

function randomPassword() {
  const chars =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*";
  const array = new Uint32Array(16);

  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(array);
  } else {
    for (let i = 0; i < array.length; i += 1) {
      array[i] = Math.floor(Math.random() * chars.length);
    }
  }

  return Array.from(array, (value) => chars[value % chars.length]).join("");
}

function toDraft(member: WorkspaceAccessMember): MemberDraft {
  return {
    name: member.user.name || "",
    email: member.user.email || "",
    loginId: member.user.loginId || "",
    role: member.role === "ADMIN" ? "ADMIN" : "MEMBER",
    password: "",
  };
}

export default function CustomerAccessManager({
  workspaceId,
  workspaceName,
}: {
  workspaceId: string;
  workspaceName: string;
}) {
  const [members, setMembers] = useState<WorkspaceAccessMember[]>([]);
  const [drafts, setDrafts] = useState<Record<string, MemberDraft>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [form, setForm] = useState<CreateAccountForm>(EMPTY_FORM);
  const [message, setMessage] = useState("");
  const [lastCredentials, setLastCredentials] = useState<{
    loginId: string;
    password: string;
    name: string;
  } | null>(null);

  const syncDrafts = useCallback((nextMembers: WorkspaceAccessMember[]) => {
    setDrafts(
      nextMembers.reduce<Record<string, MemberDraft>>((acc, member) => {
        acc[member.id] = toDraft(member);
        return acc;
      }, {})
    );
  }, []);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/customers/${workspaceId}/members`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load access accounts");
      }

      const nextMembers = (data.members || []) as WorkspaceAccessMember[];
      setMembers(nextMembers);
      syncDrafts(nextMembers);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to load access accounts");
    } finally {
      setLoading(false);
    }
  }, [syncDrafts, workspaceId]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const activeMembers = useMemo(
    () => members.filter((member) => !member.user.isSuperAdmin),
    [members]
  );

  async function copyText(value: string, success: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage(success);
    } catch {
      setMessage("Clipboard copy failed");
    }
  }

  async function createAccount() {
    setSubmitting(true);
    setMessage("");
    try {
      const res = await fetch(`/api/admin/customers/${workspaceId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create account");
      }

      const createdMember = data.member as WorkspaceAccessMember;
      const nextMembers = [...members, createdMember];
      setMembers(nextMembers);
      syncDrafts(nextMembers);
      setLastCredentials({
        loginId: createdMember.user.loginId || form.loginId,
        password: createdMember.user.password || form.password,
        name: form.name || createdMember.user.name || workspaceName,
      });
      setForm(EMPTY_FORM);
      setMessage(`Created access account ${createdMember.user.loginId}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to create account");
    } finally {
      setSubmitting(false);
    }
  }

  async function saveMember(memberId: string) {
    const draft = drafts[memberId];
    if (!draft) return;
    const passwordChanged = Boolean(draft.password.trim());

    setSavingId(memberId);
    setMessage("");
    try {
      const res = await fetch(`/api/admin/customers/${workspaceId}/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: draft.name,
          email: draft.email,
          loginId: draft.loginId,
          role: draft.role,
          ...(passwordChanged && draft.password ? { password: draft.password } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update account");
      }

      const updatedMember = data.member as WorkspaceAccessMember;
      const nextMembers = members.map((member) =>
        member.id === memberId ? updatedMember : member
      );
      setMembers(nextMembers);
      syncDrafts(nextMembers);
      if (passwordChanged && draft.password) {
        setLastCredentials({
          loginId: updatedMember.user.loginId || draft.loginId,
          password: updatedMember.user.password || draft.password,
          name: updatedMember.user.name || draft.name || workspaceName,
        });
      }
      setMessage(`Updated ${updatedMember.user.loginId || updatedMember.user.email}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to update account");
    } finally {
      setSavingId(null);
    }
  }

  async function removeMember(memberId: string) {
    const member = members.find((entry) => entry.id === memberId);
    if (!member) return;

    const target = member.user.loginId || member.user.email;
    if (!confirm(`Remove ${target} from ${workspaceName}?`)) {
      return;
    }

    setDeletingId(memberId);
    setMessage("");
    try {
      const res = await fetch(`/api/admin/customers/${workspaceId}/members/${memberId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to remove account");
      }

      const nextMembers = members.filter((entry) => entry.id !== memberId);
      setMembers(nextMembers);
      syncDrafts(nextMembers);
      setMessage(`Removed ${target}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to remove account");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="rounded-xl border border-gray-800 bg-gray-950 p-5">
          <div className="mb-4 flex items-center gap-2">
            <Shield className="h-5 w-5 text-gray-300" />
            <div>
              <h2 className="text-lg font-semibold text-white">Client Access Accounts</h2>
              <p className="text-sm text-gray-400">
                Every client login needs a real email so they can recover access with a
                one-time credential reset link.
              </p>
            </div>
          </div>

          {message ? (
            <div className="mb-4 rounded-lg border border-gray-800 bg-gray-900 px-3 py-2 text-sm text-gray-200">
              {message}
            </div>
          ) : null}

          {loading ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-gray-500" />
            </div>
          ) : activeMembers.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gray-800 px-4 py-8 text-center text-sm text-gray-500">
              No client logins yet. Create the first account on the right.
            </div>
          ) : (
            <div className="space-y-4">
              {activeMembers.map((member) => {
                const draft = drafts[member.id];
                if (!draft) return null;

                return (
                  <div
                    key={member.id}
                    className="rounded-xl border border-gray-800 bg-gray-900/70 p-4"
                  >
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-white">
                          {member.user.name || member.user.loginId || member.user.email}
                        </p>
                        <p className="text-xs text-gray-500">
                          Created {new Date(member.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          copyText(
                            [
                              `Workspace: ${workspaceName}`,
                              `Login ID: ${draft.loginId || member.user.loginId || ""}`,
                              `Password: ${draft.password || "(not stored; rotate to share a new one)"}`,
                            ].join("\n"),
                            "Login details copied"
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-gray-700 px-2.5 py-1.5 text-xs text-gray-300 hover:bg-gray-800"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy Login
                      </button>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      <Field
                        label="Name"
                        value={draft.name}
                        onChange={(value) =>
                          setDrafts((current) => ({
                            ...current,
                            [member.id]: { ...current[member.id], name: value },
                          }))
                        }
                      />
                      <Field
                        label="Login ID"
                        value={draft.loginId}
                        onChange={(value) =>
                          setDrafts((current) => ({
                            ...current,
                            [member.id]: { ...current[member.id], loginId: value },
                          }))
                        }
                      />
                      <Field
                        label="Email"
                        value={draft.email}
                        onChange={(value) =>
                          setDrafts((current) => ({
                            ...current,
                            [member.id]: { ...current[member.id], email: value },
                          }))
                        }
                      />
                      <SelectField
                        label="Role"
                        value={draft.role}
                        options={[
                          { value: "MEMBER", label: "Member" },
                          { value: "ADMIN", label: "Admin" },
                        ]}
                        onChange={(value) =>
                          setDrafts((current) => ({
                            ...current,
                            [member.id]: {
                              ...current[member.id],
                              role: value as MemberRole,
                            },
                          }))
                        }
                      />
                      <div className="md:col-span-2">
                        <Field
                          label="New Password"
                          type="text"
                          value={draft.password}
                          placeholder="Leave blank to keep current password"
                          onChange={(value) =>
                            setDrafts((current) => ({
                              ...current,
                              [member.id]: { ...current[member.id], password: value },
                            }))
                          }
                          action={
                            <button
                              type="button"
                              onClick={() =>
                                setDrafts((current) => ({
                                  ...current,
                                  [member.id]: {
                                    ...current[member.id],
                                    password: randomPassword(),
                                  },
                                }))
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-gray-700 px-2 py-1 text-xs text-gray-300 hover:bg-gray-800"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Generate
                            </button>
                          }
                        />
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        onClick={() => saveMember(member.id)}
                        disabled={savingId === member.id}
                        className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-medium text-black hover:bg-gray-200 disabled:opacity-50"
                      >
                        {savingId === member.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <KeyRound className="h-4 w-4" />
                        )}
                        Save Changes
                      </button>
                      <button
                        onClick={() => removeMember(member.id)}
                        disabled={deletingId === member.id}
                        className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-50"
                      >
                        {deletingId === member.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                        Remove Access
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <aside className="rounded-xl border border-gray-800 bg-gray-950 p-5">
          <h2 className="mb-1 text-lg font-semibold text-white">Create Client Login</h2>
          <p className="mb-4 text-sm text-gray-400">
            Set the first login ID and password here. After that, the client can recover
            access by email and create a new login ID and password on their own.
          </p>

          <div className="space-y-3">
            <Field
              label="Client Name"
              value={form.name}
              onChange={(value) => setForm((current) => ({ ...current, name: value }))}
            />
            <Field
              label="Login ID"
              value={form.loginId}
              onChange={(value) => setForm((current) => ({ ...current, loginId: value }))}
            />
            <Field
              label="Email"
              value={form.email}
              onChange={(value) => setForm((current) => ({ ...current, email: value }))}
            />
            <SelectField
              label="Role"
              value={form.role}
              options={[
                { value: "MEMBER", label: "Member: stats + chats" },
                { value: "ADMIN", label: "Admin: can manage workspace" },
              ]}
              onChange={(value) =>
                setForm((current) => ({ ...current, role: value as MemberRole }))
              }
            />
            <Field
              label="Password"
              type="text"
              value={form.password}
              onChange={(value) => setForm((current) => ({ ...current, password: value }))}
              action={
                <button
                  type="button"
                  onClick={() =>
                    setForm((current) => ({ ...current, password: randomPassword() }))
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-gray-700 px-2 py-1 text-xs text-gray-300 hover:bg-gray-800"
                >
                  <RefreshCw className="h-3 w-3" />
                  Generate
                </button>
              }
            />
            <button
              onClick={createAccount}
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Shield className="h-4 w-4" />
              )}
              Create Access Account
            </button>
          </div>

          {lastCredentials ? (
            <div className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-100">
              <p className="font-medium">Latest credentials</p>
              <p className="mt-2 whitespace-pre-wrap text-emerald-50">
                {`Workspace: ${workspaceName}
Name: ${lastCredentials.name}
Login ID: ${lastCredentials.loginId}
Password: ${lastCredentials.password}`}
              </p>
              <button
                onClick={() =>
                  copyText(
                    `Workspace: ${workspaceName}\nName: ${lastCredentials.name}\nLogin ID: ${lastCredentials.loginId}\nPassword: ${lastCredentials.password}`,
                    "Latest credentials copied"
                  )
                }
                className="mt-3 inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 px-3 py-1.5 text-xs font-medium text-emerald-50 hover:bg-emerald-500/10"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Credentials
              </button>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  action,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  action?: ReactNode;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label className="text-sm text-gray-400">{label}</label>
        {action}
      </div>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-gray-800 bg-gray-900 px-3 py-2 text-sm text-white"
      />
    </div>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm text-gray-400">{label}</label>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-gray-800 bg-gray-900 px-3 py-2 text-sm text-white"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
