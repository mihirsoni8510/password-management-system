"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import InviteUserModal from "@/components/InviteUserModal";
import { useAuthUsers, useDeleteAuthUser } from "@/hooks/useTenants";
import { User, Trash2 } from "lucide-react";
import { toast } from "sonner";

export default function UsersPage() {
  const { id } = useParams();
  const tenantId = id as string;
  
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const { data: users = [], isLoading, error, refetch } = useAuthUsers();
  const deleteAuthUserMutation = useDeleteAuthUser();

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const getStatusBadgeColor = (emailConfirmed: boolean) => {
    return emailConfirmed 
      ? 'bg-green-100 text-green-800' 
      : 'bg-yellow-100 text-yellow-800';
  };

  const getStatusText = (emailConfirmed: boolean) => {
    return emailConfirmed ? 'CONFIRMED' : 'PENDING';
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'super_admin':
        return 'bg-purple-100 text-purple-800';
      case 'admin':
        return 'bg-blue-100 text-blue-800';
      case 'user':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const handleDeleteUser = async (userId: string, userEmail: string) => {
    toast(`Are you sure you want to permanently delete user "${userEmail}" from the system?`, {
      description: "This action cannot be undone.",
      action: {
        label: "Delete",
        onClick: async () => {
          try {
            await deleteAuthUserMutation.mutateAsync(userId);
            toast.success("User deleted successfully", {
              description: `${userEmail} has been permanently removed from the system.`
            });
          } catch (error) {
            toast.error("Failed to delete user", {
              description: error instanceof Error ? error.message : 'An unexpected error occurred'
            });
          }
        },
      },
      cancel: {
        label: "Cancel",
        onClick: () => {
          toast.dismiss();
        }
      }
    });
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center">
          <div className="text-lg">Loading users...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center">
          <div className="text-center">
            <User className="h-12 w-12 mx-auto mb-4 opacity-50 text-red-500" />
            <h2 className="text-xl font-semibold text-red-600 mb-2">Access Denied</h2>
            <p className="text-gray-600">You don&apos;t have permission to view the users page.</p>
            <p className="text-sm text-gray-500 mt-2">Only admins and super admins can access this page.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2">
          <User className="h-6 w-6" />
          <h1 className="text-2xl font-bold">All Authenticated Users</h1>
        </div>
        <Button onClick={() => setInviteModalOpen(true)}>
          Invite New User
        </Button>
      </div>

      {/* Users Table */}
      <Card>
        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">All Users ({users.length})</h2>
          </div>
          
          {users.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <User className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No authenticated users found in the system.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Email Status</TableHead>
                  <TableHead>Created Date</TableHead>
                  <TableHead>Last Sign In</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      {user.email}
                    </TableCell>
                    <TableCell>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getRoleBadgeColor(user.role)}`}>
                        {user.role.replace('_', ' ').toUpperCase()}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadgeColor(!!user.email_confirmed_at)}`}>
                        {getStatusText(!!user.email_confirmed_at)}
                      </span>
                    </TableCell>
                    <TableCell>
                      {user.created_at ? formatDate(user.created_at) : 'N/A'}
                    </TableCell>
                    <TableCell>
                      {user.last_sign_in_at ? formatDate(user.last_sign_in_at) : 'Never'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-600 hover:text-red-700"
                        onClick={() => handleDeleteUser(user.id, user.email)}
                        disabled={deleteAuthUserMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </Card>

      {/* Add User Modal */}
      <InviteUserModal
        open={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        tenantId={tenantId}
        onSuccess={() => {
          refetch(); // Refresh the users list
          setInviteModalOpen(false);
        }}
      />
    </div>
  );
}
