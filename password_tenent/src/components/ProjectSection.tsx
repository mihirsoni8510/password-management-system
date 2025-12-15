import { Button } from "@/components/ui/button";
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
        <div className="mt-4 border p-3 rounded">
            <div className="flex justify-between items-center mb-2">
                <h2 className="font-semibold">Details</h2>
                {isAdminOrSuperAdmin && (
                    <div className="flex gap-2">
                        <Button variant="outline" onClick={handleAssignUsers}>
                            Assign User
                        </Button>
                        <Button className="!text-white" onClick={onEdit}>Edit Project</Button>
                    </div>
                )}
            </div>
            <p>Project Name: {project.name}</p>
            <p>Client Name: {project.client_name}</p>
            <p>
                Start Date:{" "}
                {project.start_date
                    ? new Date(project.start_date).toLocaleDateString()
                    : "N/A"}
            </p>
        </div>
    );
}
