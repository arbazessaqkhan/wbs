"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth-client";
import { Loader2 } from "lucide-react";

export default function RootPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();

  useEffect(() => {
    if (!isPending) {
      if (session?.user) {
        router.push("/dashboard");
      } else {
        router.push("/login");
      }
    }
  }, [session, isPending, router]);

  return (
    <div className="min-h-screen flex items-center justify-center stripi-mesh-bg">
      <div className="text-center space-y-4">
        <Loader2 className="w-8 h-8 text-[#047857] animate-spin mx-auto" />
        <p className="text-xs text-[#0d253d] font-medium">Loading JKSPDC Tracking System...</p>
      </div>
    </div>
  );
}
