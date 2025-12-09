import { Button } from "@/components/ui/button";
import { Project, User } from "@/types/types";
import { getProjectUsers } from "@/actions/users";
import { toast } from "sonner";

interface ProjectMetadataProps {
    project: Project;
    isAdminOrSuperAdmin: boolean;
    onEdit: () => void;
    onAssignUsers: (users: User[]) => void;
}

export function ProjectMetadata({
    project,
    isAdminOrSuperAdmin,
    onEdit,
    onAssignUsers,
}: ProjectMetadataProps) {
    const handleAssignUsers = async () => {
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
                        <Button onClick={onEdit}>Edit Project</Button>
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
