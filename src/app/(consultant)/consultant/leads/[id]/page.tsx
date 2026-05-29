import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarCheck, MessageSquare, Phone } from "lucide-react";

import { getConsultantForWorkspaceUser } from "@/lib/consultants";
import { prisma } from "@/lib/db";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";

export default async function ConsultantLeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user?.id) redirect("/");

  const membership = await getWorkspaceForAPI(user.id);
  if (!membership) redirect("/");

  const consultant = await getConsultantForWorkspaceUser({
    workspaceId: membership.workspaceId,
    userId: user.id,
    userEmail: user.email,
  });

  if (!consultant) redirect("/consultant");

  const lead = await prisma.lead.findFirst({
    where: {
      id,
      workspaceId: membership.workspaceId,
      OR: [
        { assignedConsultantId: consultant.id },
        {
          assignedConsultantId: null,
          automationState: { is: { status: "HANDOFF_REQUIRED" } },
        },
      ],
    },
    include: {
      conversations: {
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
            take: 80,
          },
        },
        orderBy: { updatedAt: "desc" },
        take: 1,
      },
      bookings: {
        orderBy: { startTime: "desc" },
        take: 5,
      },
      callLogs: {
        orderBy: { createdAt: "desc" },
        take: 5,
      },
      memory: {
        select: {
          summary: true,
          extractedFacts: true,
        },
      },
      automationState: true,
      assignedConsultant: {
        select: {
          id: true,
          name: true,
          title: true,
          phone: true,
          email: true,
        },
      },
    },
  });

  if (!lead) notFound();

  const conversation = lead.conversations[0] || null;
  const latestCall = lead.callLogs[0] || null;
  const nextBooking = lead.bookings.find(
    (booking) =>
      booking.status === "CONFIRMED" &&
      booking.startTime.getTime() >= Date.now()
  );
  const metadata =
    lead.metadata && typeof lead.metadata === "object" && !Array.isArray(lead.metadata)
      ? (lead.metadata as Record<string, unknown>)
      : {};
  const knownPreferences =
    lead.memory?.extractedFacts &&
    typeof lead.memory.extractedFacts === "object" &&
    !Array.isArray(lead.memory.extractedFacts)
      ? (lead.memory.extractedFacts as Record<string, unknown>)
      : {};
  const leadBrief =
    lead.memory?.summary ||
    readMetadata(metadata, "summary") ||
    readMetadata(metadata, "leadSummary") ||
    "Not captured";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href="/consultant"
            className="inline-flex items-center gap-2 text-sm font-medium text-black/60 hover:text-black"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to workbench
          </Link>
          <h1 className="mt-3 text-2xl font-bold">
            {lead.name || lead.whatsappName || lead.whatsappPhone}
          </h1>
          <p className="mt-1 text-sm text-black/60">{lead.whatsappPhone}</p>
        </div>
        <div className="rounded-lg border border-black/10 px-4 py-3 text-sm">
          <p className="font-medium">{lead.status.replaceAll("_", " ")}</p>
          <p className="text-black/55">Score {lead.score}</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Lead brief">
          <Field label="Requirement" value={leadBrief} />
          <Field label="Budget" value={readPreference(metadata, knownPreferences, "budget")} />
          <Field
            label="Location"
            value={readPreference(metadata, knownPreferences, "preferredLocation", "location")}
          />
          <Field label="Timeline" value={readPreference(metadata, knownPreferences, "timeline")} />
          <Field
            label="Assigned consultant"
            value={lead.assignedConsultant?.name || "Unassigned handoff"}
          />
        </Panel>

        <Panel title="Next work">
          <Field
            label="Automation state"
            value={lead.automationState?.status.replaceAll("_", " ") || "Active"}
          />
          <Field
            label="Handoff reason"
            value={lead.automationState?.handoffReason || "None"}
          />
          <Field
            label="Next action at"
            value={
              lead.automationState?.nextActionAt
                ? lead.automationState.nextActionAt.toLocaleString()
                : "Not scheduled"
            }
          />
        </Panel>

        <Panel title="Activity">
          <Field
            label="Next booking"
            value={
              nextBooking
                ? `${nextBooking.title} - ${nextBooking.startTime.toLocaleString()}`
                : "No confirmed booking"
            }
          />
          <Field
            label="Latest call"
            value={
              latestCall
                ? `${latestCall.status}${latestCall.outcome ? ` - ${latestCall.outcome}` : ""}`
                : "No calls yet"
            }
          />
          <Field label="Updated" value={lead.updatedAt.toLocaleString()} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Panel title="WhatsApp thread">
          {conversation?.messages.length ? (
            <div className="space-y-3">
              {conversation.messages.map((message) => (
                <div
                  key={message.id}
                  className={`rounded-lg border border-black/10 p-3 ${
                    message.role === "USER" ? "bg-white" : "bg-black text-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 text-xs opacity-70">
                    <span>{message.role === "USER" ? "Lead" : "Team/Priya"}</span>
                    <span>{message.createdAt.toLocaleString()}</span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm">{message.content}</p>
                </div>
              ))}
            </div>
          ) : (
            <Empty icon={MessageSquare} text="No WhatsApp messages found." />
          )}
        </Panel>

        <div className="space-y-4">
          <Panel title="Bookings">
            {lead.bookings.length ? (
              <div className="space-y-3">
                {lead.bookings.map((booking) => (
                  <MiniRow
                    key={booking.id}
                    icon={CalendarCheck}
                    title={booking.title}
                    value={`${booking.status} - ${booking.startTime.toLocaleString()}`}
                  />
                ))}
              </div>
            ) : (
              <Empty icon={CalendarCheck} text="No bookings yet." />
            )}
          </Panel>

          <Panel title="Calls">
            {lead.callLogs.length ? (
              <div className="space-y-3">
                {lead.callLogs.map((call) => (
                  <MiniRow
                    key={call.id}
                    icon={Phone}
                    title={call.status}
                    value={call.summary || call.outcome || call.createdAt.toLocaleString()}
                  />
                ))}
              </div>
            ) : (
              <Empty icon={Phone} text="No calls yet." />
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-black/10 bg-white p-5">
      <h2 className="font-semibold">{title}</h2>
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.12em] text-black/45">{label}</p>
      <p className="mt-1 text-sm">{value || "Not captured"}</p>
    </div>
  );
}

function MiniRow({
  icon: Icon,
  title,
  value,
}: {
  icon: typeof Phone;
  title: string;
  value: string;
}) {
  return (
    <div className="flex gap-3 rounded-lg border border-black/10 p-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-1 text-sm text-black/60">{value}</p>
      </div>
    </div>
  );
}

function Empty({ icon: Icon, text }: { icon: typeof Phone; text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-dashed border-black/15 p-4 text-sm text-black/55">
      <Icon className="h-4 w-4" />
      {text}
    </div>
  );
}

function readMetadata(metadata: Record<string, unknown>, key: string) {
  const value = metadata[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readPreference(
  metadata: Record<string, unknown>,
  knownPreferences: Record<string, unknown>,
  ...keys: string[]
) {
  for (const key of keys) {
    const memoryValue = readMetadata(knownPreferences, key);
    if (memoryValue) return memoryValue;

    const metadataValue = readMetadata(metadata, key);
    if (metadataValue) return metadataValue;
  }

  return "Not captured";
}
