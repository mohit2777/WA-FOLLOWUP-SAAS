const SIMULATOR_VAPI_SERVER_SECRET = "mock_vapi_secret";

export function resolveSimulatorVapiServerSecret(
  env: NodeJS.ProcessEnv = process.env
) {
  const configured = env.VAPI_SERVER_SECRET?.trim();
  if (configured) {
    return configured;
  }

  if (env.NODE_ENV === "production") {
    throw new Error(
      "VAPI_SERVER_SECRET is required before running Vapi simulator callbacks in production."
    );
  }

  env.VAPI_SERVER_SECRET = SIMULATOR_VAPI_SERVER_SECRET;
  return SIMULATOR_VAPI_SERVER_SECRET;
}
