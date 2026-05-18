"use client";

import type { ComponentType } from "react";
import { MapPin, Target, Timer, WalletCards } from "lucide-react";

import {
  getRealEstateMissingFields,
  getRealEstateProfile,
} from "@/lib/real-estate/profile";
import { recommendRealEstateNextAction } from "@/lib/real-estate/next-action";
import type {
  RealEstateLeadProfile,
  RealEstateScoreBand,
} from "@/lib/real-estate/types";

type LeadProfileSummaryProps = {
  metadata: unknown;
  score: number;
  compact?: boolean;
};

function hasProfile(profile: RealEstateLeadProfile) {
  return Object.keys(profile).length > 0;
}

function scoreBand(score: number): RealEstateScoreBand {
  if (score >= 80) return "HOT";
  if (score >= 60) return "QUALIFIED";
  if (score >= 40) return "NURTURE";
  return "LOW";
}

function bandClass(band: RealEstateScoreBand) {
  switch (band) {
    case "HOT":
      return "bg-red-100 text-red-700";
    case "QUALIFIED":
      return "bg-emerald-100 text-emerald-700";
    case "NURTURE":
      return "bg-amber-100 text-amber-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

function readable(value: string | undefined) {
  return value ? value.replaceAll("_", " ").toLowerCase() : "Not captured";
}

function formatBudget(profile: RealEstateLeadProfile) {
  const currency = profile.budgetCurrency || "INR";
  const formatter = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  });

  if (profile.budgetMin != null && profile.budgetMax != null) {
    return `${currency} ${formatter.format(profile.budgetMin)} - ${formatter.format(profile.budgetMax)}`;
  }

  if (profile.budgetMin != null) {
    return `${currency} ${formatter.format(profile.budgetMin)}+`;
  }

  if (profile.budgetMax != null) {
    return `Up to ${currency} ${formatter.format(profile.budgetMax)}`;
  }

  return "Not captured";
}

function joinList(value: string[] | undefined) {
  return value && value.length > 0 ? value.join(", ") : "Not captured";
}

function propertyNeed(profile: RealEstateLeadProfile) {
  return (
    [profile.configuration, profile.propertyType].filter(Boolean).join(" / ") ||
    "Not captured"
  );
}

export default function LeadProfileSummary({
  metadata,
  score,
  compact = false,
}: LeadProfileSummaryProps) {
  const profile = getRealEstateProfile(metadata);
  const band = scoreBand(score);
  const nextAction = recommendRealEstateNextAction({ profile, score });
  const missing = getRealEstateMissingFields(profile);

  if (compact) {
    if (!hasProfile(profile)) {
      return (
        <span className="text-xs text-muted-foreground">
          Real-estate profile not captured yet
        </span>
      );
    }

    return (
      <div className="min-w-[220px] space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${bandClass(
              band
            )}`}
          >
            {band}
          </span>
          <span className="text-xs font-medium text-slate-700">
            {propertyNeed(profile)}
          </span>
        </div>
        <p className="truncate text-xs text-muted-foreground">
          {joinList(profile.preferredLocations)} - {formatBudget(profile)}
        </p>
        <p className="truncate text-xs font-medium text-slate-700">
          {nextAction.action}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Real Estate Qualification</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Requirement, buying intent, and next best action.
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${bandClass(
            band
          )}`}
        >
          {band}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <SummaryItem
          icon={WalletCards}
          label="Budget"
          value={formatBudget(profile)}
        />
        <SummaryItem
          icon={MapPin}
          label="Location"
          value={joinList(profile.preferredLocations)}
        />
        <SummaryItem icon={Target} label="Need" value={propertyNeed(profile)} />
        <SummaryItem icon={Timer} label="Timeline" value={readable(profile.timeline)} />
      </div>

      <div className="mt-4 rounded-xl border bg-muted/40 p-4">
        <p className="text-xs font-semibold uppercase text-muted-foreground">
          Next Best Action
        </p>
        <p className="mt-1 text-sm font-medium">{nextAction.action}</p>
        <p className="mt-1 text-xs text-muted-foreground">{nextAction.reason}</p>
      </div>

      <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <Field label="Lead type" value={readable(profile.leadType)} />
        <Field label="Purpose" value={readable(profile.purpose)} />
        <Field label="Financing" value={profile.financing || "Not captured"} />
        <Field
          label="Decision maker"
          value={profile.decisionMaker || "Not captured"}
        />
        <Field label="Site visit" value={readable(profile.siteVisitInterest)} />
        <Field label="Projects" value={joinList(profile.projectInterest)} />
      </div>

      {profile.objections && profile.objections.length > 0 ? (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase text-muted-foreground">
            Objections
          </p>
          <p className="mt-1 text-sm">{profile.objections.join(", ")}</p>
        </div>
      ) : null}

      {missing.length > 0 ? (
        <p className="mt-4 text-xs text-muted-foreground">
          Missing:{" "}
          {missing.map((field) => field.replaceAll("_", " ")).join(", ")}
        </p>
      ) : null}
    </div>
  );
}

function SummaryItem({
  icon: Icon,
  label,
  value,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border bg-background p-3">
      <Icon className="mt-0.5 h-4 w-4 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="max-w-[60%] truncate text-right font-medium">{value}</span>
    </div>
  );
}
