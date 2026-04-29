export async function readJsonResponse<T>(
  response: Response,
  fallbackMessage: string
): Promise<T> {
  const rawText = await response.text();

  let parsed: any = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      if (!response.ok) {
        throw new Error(fallbackMessage);
      }
      throw new Error("The server returned an invalid JSON response.");
    }
  }

  if (!response.ok) {
    throw new Error(
      parsed?.error || parsed?.message || parsed?.details || fallbackMessage
    );
  }

  return parsed as T;
}

export async function readJsonErrorMessage(
  response: Response,
  fallbackMessage: string
) {
  const rawText = await response.text();
  if (!rawText) {
    return fallbackMessage;
  }

  try {
    const parsed = JSON.parse(rawText);
    return parsed?.error || parsed?.message || parsed?.details || fallbackMessage;
  } catch {
    return fallbackMessage;
  }
}
