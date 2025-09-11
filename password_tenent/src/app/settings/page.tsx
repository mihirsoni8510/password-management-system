"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase"; 
import { Button } from "@/components/ui/button";
import InviteUserModal from "@/components/InviteUserModal";

export default function SettingsPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadTenant() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setLoading(false);
        return;
      }

      // get tenant membership
      const { data: tenantMembers } = await supabase
        .from("tenant_members")
        .select("tenant_id, role")
        .eq("user_id", user.id);

      if (tenantMembers && tenantMembers.length > 0) {
        setTenantId(tenantMembers[0].tenant_id); 
      }

      setLoading(false);
    }

    loadTenant();
  }, []);

  if (loading) return <p className="p-6">Loading...</p>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Settings</h1>

      <div className="flex gap-4">
        {/* Invite user button */}
        <Button onClick={() => setIsModalOpen(true)}>Invite User</Button>
      </div>

      {/* Invite User Modal */}
      <InviteUserModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        tenantId={tenantId ?? undefined} // ✅ pass actual tenantId if available
      />
    </div>
  );
}
