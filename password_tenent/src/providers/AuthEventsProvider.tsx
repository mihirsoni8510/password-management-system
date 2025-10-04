"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useQueryClient } from "@tanstack/react-query";

export default function AuthEventsProvider() {
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      switch (event) {
        case "SIGNED_IN":
        case "TOKEN_REFRESHED":
        case "USER_UPDATED": {
          // Invalidate tenant-related queries so UI updates immediately
          queryClient.invalidateQueries({ queryKey: ["myTenants"] });
          queryClient.invalidateQueries({ queryKey: ["tenants"] });
          // If navbar or other parts are server-rendered based on auth, refresh
          router.refresh();
          break;
        }
        case "SIGNED_OUT": {
          queryClient.clear();
          router.refresh();
          break;
        }
        default:
          break;
      }
    });

    return () => {
      subscription.subscription.unsubscribe();
    };
  }, [queryClient, router]);

  return null;
}
