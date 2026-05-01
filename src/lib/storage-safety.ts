export function isHostedEphemeralRuntime() {
  return Boolean(process.env.VERCEL);
}

export function isStrictProductionStorageMode() {
  return (
    process.env.REQUIRE_DURABLE_STORAGE === "true" ||
    (process.env.NODE_ENV === "production" && isHostedEphemeralRuntime())
  );
}

export function getDurableStorageRequirementMessage(featureLabel: string) {
  return `${featureLabel} requires durable object storage in this deployment. Configure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY so files are stored in Supabase Storage instead of ephemeral local disk.`;
}
