// Public URLs only. No secrets belong in this module.
export const PRODUCTION_CLIENT_URL =
  "https://pizzahub-client-one-mu.vercel.app";

export const PRODUCTION_SERVER_URL =
  "https://pizzahub-server-liard.vercel.app";

const configuredServerURL = process.env.NEXT_PUBLIC_SERVER_URL?.replace(
  /\/$/,
  ""
);

// Without a configured API URL the auth client would silently talk to the
// frontend origin, which is the main cause of "session disappears" bugs.
export const SERVER_URL =
  configuredServerURL ||
  (process.env.NODE_ENV === "production"
    ? PRODUCTION_SERVER_URL
    : "http://localhost:5000");
