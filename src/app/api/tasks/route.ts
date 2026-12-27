import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { TaskModel } from "@/models/Task";
import { pickTaskFields } from "@/lib/validate";

export async function GET() {
  try {
    await connectDB();
    const tasks = await TaskModel.find().sort({ createdAt: -1 }).lean();
    return NextResponse.json(tasks);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await connectDB();
    const body = await request.json();
    const task = await TaskModel.create(pickTaskFields(body));
    return NextResponse.json(task, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
