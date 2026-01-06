import { useState, useCallback } from "react";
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
import { Pencil, Trash2, Shield } from "lucide-react";
import { CredentialsTableProps } from "@/types/types";
import { Loading } from "@/components/ui/loading";

const COPY_TIMEOUT = 100;

export function CredentialsTable({
    credentials,
    isLoading,
    isAdminOrSuperAdmin,
    onEdit,
    onDelete,
    onManagePermissions,
}: CredentialsTableProps) {
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);

    const handleCopyEmail = useCallback((email: string, credId: string) => {
        navigator.clipboard.writeText(email);
        setCopiedEmailId(credId);
        setTimeout(() => setCopiedEmailId(null), COPY_TIMEOUT);
    }, []);

    const handleCopyPassword = useCallback((password: string, credId: string) => {
        navigator.clipboard.writeText(password);
        setCopiedId(credId);
        setTimeout(() => setCopiedId(null), COPY_TIMEOUT);
    }, []);

    if (isLoading) {
        return <Loading text="Loading credentials..." className="p-4" />;
    }

    if (credentials.length === 0) {
        return <p className="text-gray-500">No credentials yet.</p>;
    }

    return (
        <Card className="overflow-hidden">
            <div className="overflow-x-auto">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className="text-center min-w-[120px]">Service</TableHead>
                            <TableHead className="text-center min-w-[150px]">URL</TableHead>
                            <TableHead className="text-center min-w-[150px]">Email</TableHead>
                            <TableHead className="text-center min-w-[120px]">Password</TableHead>
                            {isAdminOrSuperAdmin && (
                                <>
                                    <TableHead className="text-center min-w-[100px]">Actions</TableHead>
                                    <TableHead className="text-center min-w-[140px]">Manage Permissions</TableHead>
                                </>
                            )}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {credentials.map((cred) => (
                            <TableRow key={cred.id}>
                                <TableCell className="text-center font-medium whitespace-nowrap">
                                    {cred.service_name}
                                </TableCell>

                                <TableCell className="max-w-[200px] text-center">
                                    {cred.url ? (
                                        <a
                                            href={cred.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-blue-600 hover:underline block truncate"
                                            title={cred.url}
                                        >
                                            {cred.url.length > 30 ? `${cred.url.substring(0, 30)}...` : cred.url}
                                        </a>
                                    ) : (
                                        "-"
                                    )}
                                </TableCell>

                                <TableCell
                                    className="cursor-pointer text-gray-700 hover:text-black relative group text-center whitespace-nowrap"
                                    onClick={() => {
                                        if (cred.email) {
                                            handleCopyEmail(cred.email, cred.id);
                                        }
                                    }}
                                    title={cred.email || undefined}
                                >
                                    {cred.email || "-"}
                                    {cred.email && (
                                        <span className="absolute -top-8 left-1/2 transform -translate-x-1/2 text-xs bg-white text-black px-2 py-1 rounded-md shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10 border">
                                            Copy
                                        </span>
                                    )}
                                    {copiedEmailId === cred.id && (
                                        <span className="absolute -top-8 left-1/2 transform -translate-x-1/2 text-xs bg-white text-black px-2 py-1 rounded-md shadow-lg z-10 border">
                                            Copied!
                                        </span>
                                    )}
                                </TableCell>

                                <TableCell
                                    className="cursor-pointer text-gray-700 hover:text-black relative group text-center whitespace-nowrap"
                                    onClick={() => {
                                        if (cred.password) {
                                            handleCopyPassword(cred.password, cred.id);
                                        }
                                    }}
                                >
                                    {cred.password}
                                    {cred.password && (
                                        <span className="absolute -top-8 left-1/2 transform -translate-x-1/2 text-xs bg-white text-black px-2 py-1 rounded-md shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10 border">
                                            Copy
                                        </span>
                                    )}
                                    {copiedId === cred.id && (
                                        <span className="absolute -top-8 left-1/2 transform -translate-x-1/2 text-xs bg-white text-black px-2 py-1 rounded-md shadow-lg z-10 border">
                                            Copied!
                                        </span>
                                    )}
                                </TableCell>

                                {isAdminOrSuperAdmin && (
                                    <TableCell className="text-center whitespace-nowrap">
                                        <div className="flex justify-center gap-2">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => onEdit(cred)}
                                            >
                                                <Pencil className="h-4 w-4" />
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="destructive"
                                                onClick={() => onDelete(cred)}
                                            >
                                                <Trash2 className="h-4 w-4 text-white" />
                                            </Button>
                                        </div>
                                    </TableCell>
                                )}

                                {isAdminOrSuperAdmin && (
                                    <TableCell className="text-center whitespace-nowrap">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => onManagePermissions(cred)}
                                        >
                                            <Shield className="w-4 h-4 mr-1" />
                                            Manage
                                        </Button>
                                    </TableCell>
                                )}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </Card>
    );
}
