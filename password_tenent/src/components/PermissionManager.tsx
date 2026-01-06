import { ReactNode, useState } from "react";
import { User } from "@/types/types";
import { UserSelect } from "@/components/Settings/UserSelect";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { cn } from "@/lib/utils";

export interface PermissionManagerProps<T> {
  availableUsers: User[];
  selectedUserId: string;
  onUserSelect: (id: string) => void;
  onGrant: () => void;
  isGranting: boolean;
  grantButtonLabel?: string;
  isLoadingUsers?: boolean;

  // Extra controls for granting (e.g. role selector)
  renderGrantControls?: () => ReactNode;

  // List
  permissions: T[];
  isLoadingPermissions: boolean;

  // Revoke matches the permission item T
  onRevoke: (item: T) => void;
  isRevoking: boolean;

  renderListItem: (item: T) => ReactNode;

  // Keys
  getItemKey: (item: T) => string;

  // Configuration
  emptyListMessage?: string;
  listTitle?: string;
  className?: string;
}

export function PermissionManager<T>({
  availableUsers,
  selectedUserId,
  onUserSelect,
  onGrant,
  isGranting,
  grantButtonLabel = "Grant",
  isLoadingUsers,
  renderGrantControls,
  permissions,
  isLoadingPermissions,
  onRevoke,
  isRevoking,
  renderListItem,
  getItemKey,
  emptyListMessage = "No permissions found",
  listTitle = "Current Access",
  className = "",
}: PermissionManagerProps<T>) {
  const [showAll, setShowAll] = useState(false);
  const INITIAL_VISIBLE_COUNT = 3;

  const hasMore = permissions.length > INITIAL_VISIBLE_COUNT;
  const visiblePermissions = showAll ? permissions : permissions.slice(0, INITIAL_VISIBLE_COUNT);

  return (
    <div className={cn("space-y-6", className)}>
      {/* Grant Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-start">
          <UserSelect
            users={availableUsers}
            value={selectedUserId}
            onChange={onUserSelect}
            disabled={isGranting}
            emptyMessage="No User Found"
            className="flex-1"
            isLoading={isLoadingUsers}
          />
          {renderGrantControls && <div className="w-full sm:w-auto">{renderGrantControls()}</div>}
          <Button
            onClick={onGrant}
            disabled={!selectedUserId || isGranting}
            className="!text-white w-full sm:w-auto"
          >
            {isGranting ? <Loading className="w-4 h-4 mr-2" /> : null}
            {grantButtonLabel}
          </Button>
        </div>
      </div>

      {/* List Section */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">{listTitle} ({permissions.length})</h4>
          {hasMore && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowAll(!showAll)}
              className="h-8 text-xs"
            >
              {showAll ? "Show Less" : "Show All"}
            </Button>
          )}
        </div>

        {isLoadingPermissions ? (
          <div className="flex justify-center py-8">
            <Loading />
          </div>
        ) : permissions.length === 0 ? (
          <div className="text-center py-8 border rounded-md bg-slate-50 border-dashed">
            <p className="text-sm text-muted-foreground">{emptyListMessage}</p>
          </div>
        ) : (
          <div className="border rounded-md divide-y bg-white overflow-hidden">
            {visiblePermissions.map((item) => (
              <div key={getItemKey(item)} className="p-3 flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors">
                <div className="flex-1 min-w-0 pr-2 overflow-hidden">
                  {renderListItem(item)}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onRevoke(item)}
                  disabled={isRevoking}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50 flex-shrink-0"
                >
                  Remove
                </Button>
              </div>
            ))}

            {!showAll && hasMore && (
              <div className="p-2 text-center bg-slate-50">
                <Button
                  variant="link"
                  size="sm"
                  onClick={() => setShowAll(true)}
                  className="text-muted-foreground text-xs"
                >
                  + {permissions.length - INITIAL_VISIBLE_COUNT} more
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
