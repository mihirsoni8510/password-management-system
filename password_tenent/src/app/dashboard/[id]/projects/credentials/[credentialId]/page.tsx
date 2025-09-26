// "use client";

// import { useRouter } from "next/navigation";
// import { Button } from "@/components/ui/button";
// import { useCredential } from "@/hooks/useCredentials";
// import { Loader2, Copy, ExternalLink } from "lucide-react";
// import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
// import { Credential } from "@/types/types";
// import { toast } from "sonner";

// type Props = {
//   params: { 
//     id: string;
//     credentialId: string;
//   };
// };

// export default function CredentialDetailPage({ params }: Props) {
//   const router = useRouter();
//   const { id: projectId, credentialId } = params;
//   const { data: credential, isLoading, error } = useCredential(credentialId);

//   const handleCopy = (text: string, message: string) => {
//     navigator.clipboard.writeText(text);
//     toast.success(`${message} copied to clipboard`);
//   };

//   if (isLoading) {
//     return (
//       <div className="flex items-center justify-center min-h-[50vh]">
//         <Loader2 className="h-8 w-8 animate-spin" />
//         <span className="ml-2">Loading credential...</span>
//       </div>
//     );
//   }

//   if (error) {
//     return (
//       <div className="max-w-2xl mx-auto p-6">
//         <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6">
//           <p className="text-red-700">
//             Error: {error instanceof Error ? error.message : 'Failed to load credential'}
//           </p>
//         </div>
//         <Button variant="outline" onClick={() => router.back()}>
//           Go Back
//         </Button>
//       </div>
//     );
//   }

//   if (!credential) {
//     return (
//       <div className="max-w-2xl mx-auto p-6">
//         <p className="mb-4">Credential not found.</p>
//         <Button variant="outline" onClick={() => router.push(`/dashboard/${projectId}/projects/credentials`)}>
//           Back to Credentials
//         </Button>
//       </div>
//     );
//   }

//   return (
//     <div className="max-w-4xl mx-auto p-6">
//       <div className="flex justify-between items-center mb-6">
//         <div>
//           <h1 className="text-2xl font-bold">{credential.service_name}</h1>
//           {credential.url && (
//             <a 
//               href={credential.url.startsWith('http') ? credential.url : `https://${credential.url}`} 
//               target="_blank" 
//               rel="noopener noreferrer"
//               className="text-blue-600 hover:underline text-sm flex items-center mt-1"
//             >
//               {credential.url}
//               <ExternalLink className="w-3 h-3 ml-1" />
//             </a>
//           )}
//         </div>
//         <div className="flex space-x-2">
//           <Button 
//             variant="outline" 
//             onClick={() => router.push(`/dashboard/${projectId}/projects/credentials/${credentialId}/edit`)}
//           >
//             Edit
//           </Button>
//           <Button 
//             variant="outline" 
//             onClick={() => router.push(`/dashboard/${projectId}/projects/credentials`)}
//           >
//             Back to List
//           </Button>
//         </div>
//       </div>

//       <div className="space-y-6">
//         <Card>
//           <CardHeader>
//             <CardTitle>Login Information</CardTitle>
//             <CardDescription>Secure details for this credential</CardDescription>
//           </CardHeader>
//           <CardContent className="space-y-4">
//             <div>
//               <p className="text-sm text-muted-foreground mb-1">Email / Username</p>
//               <div className="flex items-center justify-between p-2 bg-muted/50 rounded-md border">
//                 <span className="font-mono text-sm">
//                   {credential.email || credential.username || 'N/A'}
//                 </span>
//                 <Button 
//                   variant="ghost" 
//                   size="icon" 
//                   className="h-8 w-8"
//                   onClick={() => handleCopy(credential.email || credential.username || '', 'Email/Username')}
//                 >
//                   <Copy className="h-3.5 w-3.5" />
//                   <span className="sr-only">Copy email/username</span>
//                 </Button>
//               </div>
//             </div>
            
//             <div>
//               <p className="text-sm text-muted-foreground mb-1">Password</p>
//               <div className="flex items-center justify-between p-2 bg-muted/50 rounded-md border">
//                 <span className="font-mono text-sm">••••••••</span>
//                 <Button 
//                   variant="ghost" 
//                   size="icon" 
//                   className="h-8 w-8"
//                   onClick={() => handleCopy(credential.password, 'Password')}
//                 >
//                   <Copy className="h-3.5 w-3.5" />
//                   <span className="sr-only">Copy password</span>
//                 </Button>
//               </div>
//             </div>
//           </CardContent>
//         </Card>

//         {credential.notes && (
//           <Card>
//             <CardHeader>
//               <CardTitle>Notes</CardTitle>
//               <CardDescription>Additional information about this credential</CardDescription>
//             </CardHeader>
//             <CardContent>
//               <div className="whitespace-pre-line bg-muted/50 p-4 rounded-md border">
//                 {credential.notes}
//               </div>
//             </CardContent>
//           </Card>
//   <div className="space-y-6">
//     <Card>
//       <CardHeader>
//         <CardTitle>Login Information</CardTitle>
//         <CardDescription>Secure details for this credential</CardDescription>
//       </CardHeader>
//       <CardContent className="space-y-4">
//         <div>
//           <p className="text-sm text-muted-foreground mb-1">Email / Username</p>
//           <div className="flex items-center justify-between p-2 bg-muted/50 rounded-md border">
//             <span className="font-mono text-sm">
//               {credentialData.email || credentialData.username || 'N/A'}
//             </span>
//             <Button 
//               variant="ghost" 
//               size="icon" 
//               className="h-8 w-8"
//               onClick={() => handleCopy(credentialData.email || credentialData.username || '', 'Email/Username')}
//             >
//               <Copy className="h-3.5 w-3.5" />
//               <span className="sr-only">Copy email/username</span>
//             </Button>
//           </div>
//         </div>
        
//         <div>
//           <p className="text-sm text-muted-foreground mb-1">Password</p>
//           <div className="flex items-center justify-between p-2 bg-muted/50 rounded-md border">
//             <span className="font-mono text-sm">••••••••</span>
//             <Button 
//               variant="ghost" 
//               size="icon" 
//               className="h-8 w-8"
//               onClick={() => handleCopy(credentialData.password, 'Password')}
//             >
//               <Copy className="h-3.5 w-3.5" />
//               <span className="sr-only">Copy password</span>
//             </Button>
//           </div>
//         </div>
//       </CardContent>
//     </Card>

//     {credentialData.notes && (
//       <Card>
//         <CardHeader>
//           <CardTitle>Notes</CardTitle>
//           <CardDescription>Additional information about this credential</CardDescription>
//         </CardHeader>
//         <CardContent>
//           <div className="whitespace-pre-line bg-muted/50 p-4 rounded-md border">
//             {credentialData.notes}
//           </div>
//         </CardContent>
//       </Card>
//     )}

//     <Card>
//       <CardHeader>
//         <CardTitle>Details</CardTitle>
//       </CardHeader>
//       <CardContent className="space-y-3">
//         <div className="flex justify-between py-2 border-b">
//           <span className="text-sm text-muted-foreground">Created</span>
//           <span className="text-sm">
//             {new Date(credentialData.created_at).toLocaleString()}
//           </span>
//         </div>
//         {credentialData.updated_at && (
//           <div className="flex justify-between py-2 border-b">
//             <span className="text-sm text-muted-foreground">Last Updated</span>
//             <span className="text-sm">
//               {new Date(credentialData.updated_at).toLocaleString()}
//             </span>
//           </div>
//         )}
//         {credentialData.updated_by && (
//           <div className="flex justify-between py-2">
//             <span className="text-sm text-muted-foreground">Last Updated By</span>
//             <span className="text-sm">{credentialData.updated_by}</span>
//           </div>
//         )}
//       </CardContent>
//     </Card>
//   </div>
// </div>

// <div className="flex justify-end space-x-4">
//   <Button 
//     variant="outline" 
//     onClick={() => router.push(`/dashboard/${projectId}/credentials`)}
//   >
//     Back to Credentials
//   </Button>
//   <Button 
//     variant="default"
//     onClick={() => router.push(`/dashboard/${projectId}/credentials/${credentialId}/edit`)}
//   >
//     Edit Credential
//   </Button>
// </div>
// </div>
//           Back to Credentials
//         </Button>
//         <Button 
//           variant="default"
//           onClick={() => router.push(`/dashboard/${projectId}/credentials/${credentialId}/edit`)}
//         >
//           Edit Credential
//         </Button>
//       </div>
//     </div>
//   );
// }
