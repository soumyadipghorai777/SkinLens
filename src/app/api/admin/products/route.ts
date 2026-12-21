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
  const [productsRes, brandsRes, categoriesRes, ingredientsRes] = await Promise.all([
    admin.from("products").select("id, slug, name, short_name, spf, pa, image_url, image_status, verification_status, sort_order").order("sort_order", { ascending: true }),
    admin.from("brands").select("id, slug, name").order("name", { ascending: true }),
    admin.from("categories").select("id, slug, name").order("sort_order", { ascending: true }),
    admin.from("ingredients").select("id", { count: "exact", head: true }),
  ]);

  if (productsRes.error) {
    return NextResponse.json({ error: productsRes.error.message }, { status: 500 });
  }

  return NextResponse.json({
    products: productsRes.data ?? [],
    brands: brandsRes.data ?? [],
    categories: categoriesRes.data ?? [],
    ingredientCount: ingredientsRes.count ?? 0,
  });
}

export async function POST(request: Request) {
  const user = await requireAdmin(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized. Please sign in to the admin panel." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body || !body.slug || !body.name || !body.short_name || !body.brand_id || !body.category_id) {
    return NextResponse.json(
      { error: "slug, name, short_name, brand_id, and category_id are required." },
      { status: 400 },
    );
  }

  const admin = createAdminSupabaseClient();
  const payload = {
    slug: String(body.slug).trim().toLowerCase(),
    name: String(body.name).trim(),
    short_name: String(body.short_name).trim(),
    brand_id: Number(body.brand_id),
    category_id: Number(body.category_id),
    size_value: body.size_value ? Number(body.size_value) : null,
    size_unit: body.size_unit ? String(body.size_unit).trim() : "g",
    mrp_inr: body.mrp_inr ? Number(body.mrp_inr) : null,
    price_checked_on: body.price_checked_on || new Date().toISOString().slice(0, 10),
    spf: body.spf ? String(body.spf).trim() : null,
    pa: body.pa ? String(body.pa).trim() : null,
    format: body.format ? String(body.format).trim() : null,
    finish: body.finish ? String(body.finish).trim() : null,
    description: String(body.description || "").trim(),
    hero_ingredients: body.hero_ingredients ? String(body.hero_ingredients).trim() : null,
    best_for: body.best_for ? String(body.best_for).trim() : null,
    not_ideal_for: body.not_ideal_for ? String(body.not_ideal_for).trim() : null,
    skin_types: body.skin_types ? String(body.skin_types).trim() : null,
    concerns: body.concerns ? String(body.concerns).trim() : null,
    ingredient_source_title: String(body.ingredient_source_title || "Official product page").trim(),
    ingredient_source_url: String(body.ingredient_source_url || "").trim(),
    ingredients_checked_on: body.ingredients_checked_on || new Date().toISOString().slice(0, 10),
    verification_status: body.verification_status || "official_with_notes",
    accent: body.accent || "teal",
    is_featured: body.is_featured ? 1 : 0,
    sort_order: body.sort_order ? Number(body.sort_order) : 100,
    image_url: body.image_url ? String(body.image_url).trim() : null,
    image_credit: body.image_credit ? String(body.image_credit).trim() : null,
    image_status: body.image_url ? "published" : "missing",
  };

  const { data, error } = await admin.from("products").insert(payload).select().single();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath(`/products/${data.slug}`);

  return NextResponse.json({ product: data }, { status: 201 });
}
