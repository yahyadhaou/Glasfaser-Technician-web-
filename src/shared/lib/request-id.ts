/**
 * Client-generated request ID for one user action (spec §14). Create it ONCE when the user
 * presses the button and keep it for every retry of that action, so the server applies it once.
 */
export const newRequestId = (): string => crypto.randomUUID();
