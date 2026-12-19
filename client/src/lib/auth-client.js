import { createAuthClient } from "better-auth/react";

import { SERVER_URL } from "./config";

export const authClient = createAuthClient({
  // Always the Express backend where Better Auth is mounted.
  baseURL: SERVER_URL,
  fetchOptions: {
    // Required so the browser sends/receives Better Auth cookies cross-origin.
    credentials: "include",
  },
});

export const {
  signIn,
  signUp,
  signOut,
  useSession,
  getSession,
  updateUser,
} = authClient;
