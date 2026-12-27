import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { CategoryModel } from "@/models/Category";
import { TaskModel } from "@/models/Task";
import { pickCategoryName } from "@/lib/validate";

type Ctx = { params: Promise<{ id: string }> };

/** Rename a category and move every task that used the old name to the new one. */
export async function PATCH(request: Request, { params }: Ctx) {
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  try {
    await connectDB();
    const name = pickCategoryName(await request.json().catch(() => ({})));
    if (!name) {
      return NextResponse.json({ error: "Category name is required (max 40 chars)" }, { status: 400 });
    }
    const current = await CategoryModel.findById(id);
    if (!current) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (current.name === name) return NextResponse.json({ _id: current._id, name });

    const clash = await CategoryModel.findOne({ _id: { $ne: id }, name: new RegExp(`^${escapeRegex(name)}$`, "i") });
    if (clash) return NextResponse.json({ error: `"${name}" already exists` }, { status: 409 });

    const oldName = current.name;
    current.name = name;
    await current.save();
    const moved = await TaskModel.updateMany({ category: oldName }, { $set: { category: name } });
    return NextResponse.json({ _id: current._id, name, tasksUpdated: moved.modifiedCount });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}

/** Delete a category. Refused while any task still uses it. */
export async function DELETE(_request: Request, { params }: Ctx) {
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  try {
    await connectDB();
    const cat = await CategoryModel.findById(id);
    if (!cat) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const inUse = await TaskModel.countDocuments({ category: cat.name });
    if (inUse > 0) {
      return NextResponse.json(
        { error: `"${cat.name}" is used by ${inUse} task${inUse === 1 ? "" : "s"}. Change those first.` },
        { status: 409 }
      );
    }
    await cat.deleteOne();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
