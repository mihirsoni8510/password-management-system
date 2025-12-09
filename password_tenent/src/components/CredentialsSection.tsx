import { useProjectUsers } from "@/hooks/useProjectUsers";
import { Credential, User } from "@/types/types";
import { useState, useCallback } from "react";
import { Card } from "@/components/ui/card";
import GrantPermissionModal from "./GrantPermissionModal";
import { Button } from "@/components/ui/button";

export function PermissionModal({
  credential,
  onClose,
}: {
  credential: Credential;
  onClose: () => void;
}) {

  const { users } = useProjectUsers(credential.project_id);


  const [refreshKey, setRefreshKey] = useState(0);

  const handleGrant = useCallback(() => {
    setRefreshKey(prev => prev + 1);
  }, []);


  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center">
      <Card className="pt-2 px-6 pb-6 w-[500px] max-h-[60vh] overflow-y-auto">
        <div className="mt-0">
          <GrantPermissionModal
            key={`${credential.id}-${refreshKey}`}
            credentialId={credential.id}
            credential={credential}
            users={users as User[]}
            onGrant={handleGrant}
            onCancel={onClose}
          />
        </div>

        <div className="mt-6 flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </Card>
    </div>
  );
}