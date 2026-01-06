import { Button } from "@/components/ui/button";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { ProjectMetadataProps, User } from "@/types/types";
import { getProjectUsers } from "@/actions/users";
import { toast } from "sonner";

export function ProjectMetadata({
    project,
    isAdminOrSuperAdmin,
    onEdit,
    onAssignUsers,
}: ProjectMetadataProps) {
    const handleAssignUsers = async () => {
        if (!project.id) return;
        try {
            const users: User[] = await getProjectUsers(project.id);
            onAssignUsers(users);
        } catch {
            toast.error("Failed to load users for assignment");
        }
    };

    return (
        <TooltipProvider>
            <div className="mt-4 border p-3 sm:p-4 rounded overflow-hidden">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
                    <h2 className="font-semibold text-lg">Details</h2>
                    {isAdminOrSuperAdmin && (
                        <div className="flex gap-2 w-full sm:w-auto">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button variant="outline" onClick={handleAssignUsers} className="flex-1 sm:flex-none">
                                        Assign User
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>Assign user to project</p>
                                </TooltipContent>
                            </Tooltip>
                            <Button className="!text-white flex-1 sm:flex-none" onClick={onEdit}>Edit Project</Button>
                        </div>
                    )}
                </div>
                <div className="space-y-2 text-sm sm:text-base">
                    <p className="break-words"><span className="font-medium text-muted-foreground">Project Name:</span> {project.name}</p>
                    <p className="break-words"><span className="font-medium text-muted-foreground">Client Name:</span> {project.client_name}</p>
                    <p>
                        <span className="font-medium text-muted-foreground">Start Date:</span>{" "}
                        {project.start_date
                            ? new Date(project.start_date).toLocaleDateString()
                            : "N/A"}
                    </p>
                </div>
            </div>
        </TooltipProvider>
    );
}
