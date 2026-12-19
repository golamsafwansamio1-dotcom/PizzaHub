"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useSession } from "@/lib/auth-client";
import { getDashboardPath } from "@/lib/roles";

// Post-login / OAuth landing route. The role is read from the authenticated
// session (MongoDB-backed), so a Google login and an email login behave the
// same way and no role is taken from the URL or a form.
export default function DashboardRouter() {
  const router = useRouter();
  const { data: session, isPending } = useSession();

  useEffect(() => {
    if (isPending) {
      return;
    }

    if (!session?.user) {
      router.replace("/login");
      return;
    }

    router.replace(getDashboardPath(session.user.role));
  }, [isPending, session, router]);

  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-orange-50">
      <p className="text-lg font-semibold text-orange-600">
        Opening your dashboard...
      </p>
    </main>
  );
}
