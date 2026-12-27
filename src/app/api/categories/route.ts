import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { CategoryModel } from "@/models/Category";
import { DEFAULT_CATEGORIES } from "@/lib/constants";
import { pickCategoryName } from "@/lib/validate";

async function listCategories() {
  const count = await CategoryModel.countDocuments();
  if (count === 0) {
    // Make sure the unique index on name exists, then upsert so concurrent
    // first requests cannot seed the defaults twice.
    await CategoryModel.init();
    await CategoryModel.bulkWrite(
      DEFAULT_CATEGORIES.map((name) => ({
        updateOne: { filter: { name }, update: { $setOnInsert: { name } }, upsert: true },
      })),
      { ordered: true }
    ).catch((err: { code?: number }) => {
      if (err.code !== 11000) throw err; // a duplicate from a parallel seed is fine
    });
  }
  return CategoryModel.find().sort({ createdAt: 1 }).select("name").lean();
}

export async function GET() {
  try {
    await connectDB();
    return NextResponse.json(await listCategories());
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await connectDB();
    const name = pickCategoryName(await request.json().catch(() => ({})));
    if (!name) {
      return NextResponse.json({ error: "Category name is required (max 40 chars)" }, { status: 400 });
    }
    const exists = await CategoryModel.findOne({ name: new RegExp(`^${escapeRegex(name)}$`, "i") });
    if (exists) {
      return NextResponse.json({ error: `"${name}" already exists` }, { status: 409 });
    }
    const created = await CategoryModel.create({ name });
    return NextResponse.json({ _id: created._id, name: created.name }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
