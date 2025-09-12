import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

interface Params {
  params: Promise<{ id: string }>;
}

// GET: List credentials for a project
export async function GET(req: Request, { params }: Params) {
  try {
    const { id: projectId } = await params;

    if (!projectId) {
      return NextResponse.json(
        { error: "Project ID is required" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    const { data, error } = await supabase
      .from("credentials")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// POST: Create a new credential
export async function POST(req: Request, { params }: Params) {
  try {
    const { id: projectId } = await params;
    const body = await req.json();

    if (!projectId || !body.service_name) {
      return NextResponse.json(
        { error: "project_id and service_name are required" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    const { data, error } = await supabase
      .from("credentials")
      .insert({
        project_id: projectId,
        service_name: body.service_name,
        url: body.url || null,
        email: body.email || null,
        password: body.password || null,

        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      console.error("Insert credential error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// PATCH: Update a credential (no params.id required here)
export async function PATCH(req: Request) {
  try {
    const supabase = await createClient();
    const body = await req.json();

    if (!body.id) {
      return NextResponse.json(
        { error: "Credential ID is required" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("credentials")
      .update({
        service_name: body.service_name,
        url: body.url,
        email: body.email,
        password: body.password,
        metadata: body.metadata,
        updated_at: new Date().toISOString(),
      })
      .eq("id", body.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// DELETE: Delete a credential (no params.id required here)
export async function DELETE(req: Request) {
  try {
    const supabase = await createClient();
    const body = await req.json();

    if (!body.id) {
      return NextResponse.json(
        { error: "Credential ID is required" },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("credentials")
      .delete()
      .eq("id", body.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
