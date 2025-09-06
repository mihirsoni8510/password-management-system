// import { NextResponse } from "next/server";
// import { createServerClient } from "@supabase/ssr";

// export async function POST(req: Request) {
//   const supabase = createServerClient(
//     process.env.NEXT_PUBLIC_SUPABASE_URL!,
//     process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
//     { cookies: () => new Headers(req.headers) }
//   );

//   const { tenant_id, name, description } = await req.json();
//   const { data: project, error } = await supabase
//     .from("projects")
//     .insert([{ tenant_id, name, description }])
//     .select()
//     .single();

//   if (error) return NextResponse.json({ error: error.message }, { status: 400 });
//   return NextResponse.json(project);
// }

import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function POST(req: Request) {
  const cookieStore = await cookies();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: any) {
          try {
            cookieStore.set({ name, value, ...options });
          } catch {
            // no-op in route handlers (Next may block setting cookies here)
          }
        },
        remove(name: string, options: any) {
          try {
            cookieStore.set({ name, value: "", ...options });
          } catch {
            // no-op
          }
        },
      },
    }
  );

  const { tenant_id, name, description } = await req.json();

  const { data: project, error } = await supabase
    .from("projects")
    .insert([{ tenant_id, name, description }])
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json(project);
}
