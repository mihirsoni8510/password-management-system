import { useProjectUsers } from "@/hooks/useProjectUsers";
import { Credential, User } from "@/types/types";
import { useState, useCallback } from "react";
import CredentialPermissionModal from "./Credentials/CredentialPermissionModal";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export function PermissionModal({
  credential,
  onClose,
}: {
  credential: Credential;
  onClose: () => void;
}) {
  const { users, isLoading } = useProjectUsers(credential.project_id);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleGrant = useCallback(() => {
    setRefreshKey(prev => prev + 1);
  }, []);

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[550px] max-w-[95vw] w-full p-0 overflow-hidden">
        <div className="max-h-[85vh] overflow-y-auto">
          <CredentialPermissionModal
            key={`${credential.id}-${refreshKey}`}
            credentialId={credential.id}
            credential={credential}
            users={users as User[]}
            onGrant={handleGrant}
            isLoadingUsers={isLoading}
            onCancel={onClose}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}