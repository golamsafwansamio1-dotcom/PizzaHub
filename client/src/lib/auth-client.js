import { createAuthClient } from "better-auth/react";

const serverURL = process.env.NEXT_PUBLIC_SERVER_URL?.replace(/\/$/, "");

export const authClient = createAuthClient({
  // Points to the Express backend where Better Auth is mounted (e.g. http://localhost:5000 or https://...vercel.app)
  baseURL: serverURL,

  fetchOptions: {
    // Required so the browser sends/receives Better Auth cookies across origins.
    credentials: "include",
  },
});

export const {
  signIn,
  signUp,
  signOut,
  useSession,
} = authClient;
