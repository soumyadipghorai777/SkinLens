import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { createAdminSupabaseClient, createPublicSupabaseClient } from "@/lib/supabase/server";

async function requireAdmin(request: Request) {
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return null;

  const supabase = createPublicSupabaseClient();
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

export async function GET() {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from("ingredients")
    .select("id, slug, inci_name, common_name, role, evidence_level, flags")
    .order("inci_name", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ingredients: data ?? [] });
}

export async function POST(request: Request) {
  const user = await requireAdmin(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized. Please sign in to the admin panel." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body || !body.slug || !body.inci_name || !body.common_name) {
    return NextResponse.json(
      { error: "slug, inci_name, and common_name are required." },
      { status: 400 },
    );
  }

  const admin = createAdminSupabaseClient();
  const payload = {
    slug: String(body.slug).trim().toLowerCase(),
    inci_name: String(body.inci_name).trim(),
    common_name: String(body.common_name).trim(),
    role: String(body.role || "Supporting ingredient").trim(),
    what_it_is: String(body.what_it_is || "").trim(),
    benefits: String(body.benefits || "").trim(),
    watch_outs: String(body.watch_outs || "").trim(),
    best_for: String(body.best_for || "").trim(),
    evidence_level: body.evidence_level || "Minimal",
    flags: body.flags ? String(body.flags).trim() : null,
  };

  const { data, error } = await admin.from("ingredients").insert(payload).select().single();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  revalidatePath("/ingredients");
  revalidatePath(`/ingredients/${data.slug}`);

  return NextResponse.json({ ingredient: data }, { status: 201 });
}
