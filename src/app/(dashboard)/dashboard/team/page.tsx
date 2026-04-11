"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Users,
  UserPlus,
  Loader2,
  Shield,
  ShieldCheck,
  Crown,
  MoreVertical,
  Trash2,
  Mail,
  Clock,
  X,
} from "lucide-react";

interface Member {
  id: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  createdAt: string;
  user: { id: string; name: string | null; email: string; image: string | null };
}

interface Invitation {
  id: string;
  email: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  status: string;
  expiresAt: string;
  createdAt: string;
}

const roleIcons = {
  OWNER: Crown,
  ADMIN: ShieldCheck,
  MEMBER: Shield,
};

const roleColors = {
  OWNER: "text-amber-600 bg-amber-50",
  ADMIN: "text-blue-600 bg-blue-50",
  MEMBER: "text-gray-600 bg-gray-50",
};

export default function TeamPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"ADMIN" | "MEMBER">("MEMBER");
  const [inviting, setInviting] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  async function loadTeam() {
    try {
      const resp = await fetch("/api/team");
      const data = await resp.json();
      setMembers(data.members || []);
      setInvitations(data.invitations || []);
    } catch {
      toast.error("Failed to load team");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTeam();
  }, []);

  async function inviteMember(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;

    setInviting(true);
    try {
      const resp = await fetch("/api/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
      });
      if (!resp.ok) {
        const err = await resp.json();
        throw new Error(err.error || "Failed to invite");
      }
      toast.success(`Invitation sent to ${inviteEmail}`);
      setInviteEmail("");
      loadTeam();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setInviting(false);
    }
  }

  async function updateRole(memberId: string, role: string) {
    try {
      const resp = await fetch(`/api/team/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (!resp.ok) {
        const err = await resp.json();
        throw new Error(err.error || "Failed to update role");
      }
      toast.success("Role updated");
      setOpenMenu(null);
      loadTeam();
    } catch (err: any) {
      toast.error(err.message);
    }
  }

  async function removeMember(memberId: string) {
    if (!confirm("Remove this team member?")) return;
    try {
      const resp = await fetch(`/api/team/${memberId}`, { method: "DELETE" });
      if (!resp.ok) {
        const err = await resp.json();
        throw new Error(err.error || "Failed to remove");
      }
      toast.success("Member removed");
      loadTeam();
    } catch (err: any) {
      toast.error(err.message);
    }
  }

  async function revokeInvite(inviteId: string) {
    try {
      const resp = await fetch(`/api/team/invitations/${inviteId}`, {
        method: "DELETE",
      });
      if (!resp.ok) throw new Error();
      toast.success("Invitation revoked");
      loadTeam();
    } catch {
      toast.error("Failed to revoke invitation");
    }
  }

  if (loading) {
    return <div className="animate-pulse h-96 bg-card rounded-2xl" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Team</h1>
        <p className="text-sm text-muted-foreground">
          Manage team members and invite new people to your workspace.
        </p>
      </div>

      {/* Invite Form */}
      <div className="bg-card border rounded-2xl p-6">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <UserPlus className="h-5 w-5" />
          Invite Team Member
        </h3>
        <form onSubmit={inviteMember} className="flex gap-3 items-end">
          <div className="flex-1">
            <label className="text-sm font-medium text-muted-foreground">
              Email Address
            </label>
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="w-full px-3 py-2 border rounded-xl text-sm mt-1 bg-background"
              placeholder="colleague@example.com"
              required
            />
          </div>
          <div className="w-36">
            <label className="text-sm font-medium text-muted-foreground">Role</label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as "ADMIN" | "MEMBER")}
              className="w-full px-3 py-2 border rounded-xl text-sm mt-1 bg-background"
            >
              <option value="MEMBER">Member</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={inviting}
            className="flex items-center gap-2 bg-primary text-primary-foreground px-5 py-2 rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
          >
            {inviting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Mail className="h-4 w-4" />
            )}
            Send Invite
          </button>
        </form>
      </div>

      {/* Members List */}
      <div className="bg-card border rounded-2xl overflow-hidden">
        <div className="p-4 border-b">
          <h3 className="font-semibold flex items-center gap-2">
            <Users className="h-5 w-5" />
            Members ({members.length})
          </h3>
        </div>

        <div className="divide-y">
          {members.map((member) => {
            const RoleIcon = roleIcons[member.role];
            return (
              <div
                key={member.id}
                className="flex items-center justify-between px-4 py-3 hover:bg-accent/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium text-primary">
                    {(member.user.name ?? member.user.email)
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      {member.user.name || member.user.email}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {member.user.email}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${roleColors[member.role]}`}
                  >
                    <RoleIcon className="h-3.5 w-3.5" />
                    {member.role}
                  </span>

                  {member.role !== "OWNER" && (
                    <div className="relative">
                      <button
                        onClick={() =>
                          setOpenMenu(
                            openMenu === member.id ? null : member.id
                          )
                        }
                        className="p-1.5 rounded-lg hover:bg-accent"
                      >
                        <MoreVertical className="h-4 w-4 text-muted-foreground" />
                      </button>

                      {openMenu === member.id && (
                        <>
                          <div
                            className="fixed inset-0 z-40"
                            onClick={() => setOpenMenu(null)}
                          />
                          <div className="absolute right-0 top-full mt-1 w-44 bg-popover border rounded-xl shadow-lg z-50 py-1">
                            {member.role !== "ADMIN" && (
                              <button
                                onClick={() => updateRole(member.id, "ADMIN")}
                                className="w-full text-left px-3 py-2 text-sm hover:bg-accent flex items-center gap-2"
                              >
                                <ShieldCheck className="h-4 w-4" />
                                Make Admin
                              </button>
                            )}
                            {member.role !== "MEMBER" && (
                              <button
                                onClick={() => updateRole(member.id, "MEMBER")}
                                className="w-full text-left px-3 py-2 text-sm hover:bg-accent flex items-center gap-2"
                              >
                                <Shield className="h-4 w-4" />
                                Make Member
                              </button>
                            )}
                            <hr className="my-1" />
                            <button
                              onClick={() => removeMember(member.id)}
                              className="w-full text-left px-3 py-2 text-sm hover:bg-destructive/10 text-destructive flex items-center gap-2"
                            >
                              <Trash2 className="h-4 w-4" />
                              Remove
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pending Invitations */}
      {invitations.length > 0 && (
        <div className="bg-card border rounded-2xl overflow-hidden">
          <div className="p-4 border-b">
            <h3 className="font-semibold flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Pending Invitations ({invitations.length})
            </h3>
          </div>

          <div className="divide-y">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between px-4 py-3 hover:bg-accent/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{inv.email}</p>
                    <p className="text-xs text-muted-foreground">
                      Invited as {inv.role} · Expires{" "}
                      {new Date(inv.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => revokeInvite(inv.id)}
                  className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                  title="Revoke invitation"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
