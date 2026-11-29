export const CLIENT_REQUEST_TIMEOUT_MS = 45_000;
export const SESSION_EXPIRED_MESSAGE = "Your session has expired. Sign in again.";

export class ClientRequestTimeoutError extends Error {
  constructor(cause: unknown) {
    super("The request took too long. Refresh to check whether it completed before trying again.", { cause });
    this.name = "ClientRequestTimeoutError";
  }
}

// Preserve real responses and caller cancellation; only bound a stalled transport.
export async function fetchWithTimeout(
  input: RequestInfo | URL,
  options: RequestInit = {},
  timeoutMs = CLIENT_REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const callerSignal = options.signal ?? (input instanceof Request ? input.signal : undefined);
  const deadline = AbortSignal.timeout(timeoutMs);
  const signal = callerSignal ? AbortSignal.any([callerSignal, deadline]) : deadline;
  try {
    return await globalThis.fetch(input, { ...options, signal });
  } catch (error) {
    if (deadline.aborted && !callerSignal?.aborted) throw new ClientRequestTimeoutError(error);
    throw error;
  }
}

export function apiFailureState(code?: string) {
  if (code === "AUTHENTICATION_FAILED") return "authentication-error" as const;
  return code === "VALIDATION_ERROR" ? "validation-error" as const : "network-error" as const;
}
