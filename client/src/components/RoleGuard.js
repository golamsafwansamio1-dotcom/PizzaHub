"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useSession } from "@/lib/auth-client";
import { DASHBOARD_PATHS, getRoleLabel } from "@/lib/roles";

// Client-side UX guard. All protected APIs are independently guarded on the
// server with Better Auth session verification + a MongoDB role check.
export default function RoleGuard({ allowedRole, children }) {
  const router = useRouter();
  const { data: session, isPending } = useSession();

  const role = session?.user?.role;
  const allowed = role === allowedRole;
  // Unknown roles must not redirect to a path they are also blocked from.
  const fallbackPath = DASHBOARD_PATHS[role] || "/login";

  useEffect(() => {
    if (isPending) {
      return;
    }

    if (!session?.user) {
      router.replace("/login");
      return;
    }

    if (!allowed) {
      router.replace(fallbackPath);
    }
  }, [isPending, session, role, allowed, fallbackPath, router]);

  if (isPending) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-lg font-semibold text-orange-600">
          Checking your session...
        </p>
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-gray-600">Redirecting to login...</p>
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
        <p className="text-lg font-semibold text-gray-800">
          You do not have access to this page.
        </p>
        <p className="text-sm text-gray-500">
          Taking you to the {getRoleLabel(role)} dashboard...
        </p>
      </div>
    );
  }

  return children;
}
