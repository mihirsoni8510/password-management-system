"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase"; // adjust path if needed
import { Permission } from "@/types/types";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";

type User = {
  id: string;
  name: string;
};
type GrantResult = Permission | { success: boolean; message?: string };

type GrantPermissionModalProps = {
  credentialId: string;
  users: User[];
  onGrant: (result: GrantResult) => void;
};

export default function GrantPermissionModal({
  credentialId,
  users,
  onGrant,
}: GrantPermissionModalProps) {
  const [selectedUser, setSelectedUser] = useState("");
  const [permission, setPermission] = useState("read");
  const [currentUserId, setCurrentUserId] = useState<string>("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setCurrentUserId(data.user.id);
    });
  }, []);

  async function handleGrant() {
    if (!currentUserId) return alert("User not authenticated");
    if (!selectedUser) return alert("Please select a user");

    const res = await fetch(
      `/api/credentials/${credentialId}/grant-permission`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": currentUserId,
        },
        body: JSON.stringify({ user_id: selectedUser, permission }),
      }
    );

    const json = await res.json();
    onGrant(json);
  }

  return (
    <Card className="p-4 space-y-4">
      <div className="space-y-2">
        <Label>Select User</Label>
        <Select value={selectedUser} onValueChange={setSelectedUser}>
          <SelectTrigger>
            <SelectValue placeholder="-- Select User --" />
          </SelectTrigger>
          <SelectContent>
            {users.map((u) => (
              <SelectItem key={u.id} value={u.id}>
                {u.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>Permission Level</Label>
        <Select value={permission} onValueChange={setPermission}>
          <SelectTrigger>
            <SelectValue placeholder="Select permission" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="read">Read</SelectItem>
            <SelectItem value="write">Write</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex justify-end">
        <Button onClick={handleGrant}>Grant Permission</Button>
      </div>
    </Card>
  );
}
