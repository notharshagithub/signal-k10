/**
 * Only accounts with this role can read data. It lives in app_metadata, which
 * only the secret key can set, so signing up on your own grants nothing.
 */
export const ANALYST_ROLE = "analyst";
