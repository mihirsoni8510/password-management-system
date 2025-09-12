// import { NextResponse } from "next/server";
// import { createClient } from "@/utils/supabase/server";

// export async function GET(req: Request) {
//   const supabase = await createClient();
//   const { data: { user } } = await supabase.auth.getUser();

//   if (!user) {
//     return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
//   }

//   // Fetch credential IDs with permission for user
//   const { data: permittedCredentials, error: permError } = await supabase
//     .from("credential_permissions")
//     .select("credential_id")
//     .eq("user_id", user.id);
// console.log(permittedCredentials,'datadata')
// console.log( user.id,'datatatatatataat')
//   if (permError) {
//     return NextResponse.json({ error: permError.message }, { status: 500 });
//   }

//   const credentialIds = permittedCredentials?.map((p) => p.credential_id);

//   if (!credentialIds || credentialIds.length === 0) {
//     return NextResponse.json([]); 
//   }

//   // Fetch credentials where id IN permitted credentials
//   const { data: credentials, error: credError } = await supabase
//     .from("credentials")
//     .select("*")
//     .in("id", credentialIds)
//     .order("created_at", { ascending: false });

//   if (credError) {
//     return NextResponse.json({ error: credError.message }, { status: 500 });
//   }

//   return NextResponse.json(credentials);
// }


import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

// 👇 put the helper above your route
import type { SupabaseClient } from '@supabase/supabase-js';

async function getUserCredentials(supabase: SupabaseClient, userId: string) {
  const { data: permitted, error: permError } = await supabase
    .from("credential_permissions")
    .select("credential_id")
    .eq("user_id", userId);
console.log(permitted,'datadata')
console.log( userId,'datatatatatataat')
  if (permError) throw new Error(permError.message);

  const ids = permitted?.map((p) => p.credential_id) ?? [];
  if (!ids.length) return [];

  const { data, error } = await supabase
    .from("credentials")
    .select("*")
    .in("id", ids)
    .order("created_at", { ascending: false });
console.log(data,'datatat')
console.log(ids,'ididdiiididdiid')
  if (error) throw new Error(error.message);
  return data;
}

// 👇 main route
export async function GET(req: Request) {
  const supabase = await createClient();

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // ✅ call the helper here
    const credentials = await getUserCredentials(supabase, user.id);
    return NextResponse.json(credentials);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
