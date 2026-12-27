import { NextResponse } from "next/server";
import mongoose, { type Model } from "mongoose";
import { connectDB } from "./mongodb";
import { pickName } from "./validate";

/**
 * Shared CRUD for the small "named list" collections (categories, repos).
 * Each route file wires a model, its defaults, and how tasks reference it.
 */
export interface ManagedListConfig {
  model: Model<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  defaults: string[];
  label: string;
  /** Number of tasks that still reference this name. */
  usage: (name: string) => Promise<number>;
  /** Rewrite task references after a rename. Returns how many tasks changed. */
  rename: (oldName: string, newName: string) => Promise<number>;
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sameName(name: string) {
  return new RegExp(`^${escapeRegex(name)}$`, "i");
}

function fail(err: unknown, status = 400) {
  return NextResponse.json({ error: (err as Error).message }, { status });
}

export function managedList(cfg: ManagedListConfig) {
  const { model, defaults, label } = cfg;

  async function list() {
    const count = await model.countDocuments();
    if (count === 0 && defaults.length) {
      // Ensure the unique index exists, then upsert so parallel first requests cannot double-seed.
      await model.init();
      const base = Date.now();
      await model
        .bulkWrite(
          defaults.map((name, i) => ({
            updateOne: {
              filter: { name },
              // Staggered createdAt keeps the defaults in list order.
              update: { $setOnInsert: { name, createdAt: new Date(base + i), updatedAt: new Date(base + i) } },
              upsert: true,
            },
          })),
          { ordered: true, timestamps: false }
        )
        .catch((err: { code?: number }) => {
          if (err.code !== 11000) throw err;
        });
    }
    return model.find().sort({ createdAt: 1, _id: 1 }).select("name").lean();
  }

  return {
    async GET() {
      try {
        await connectDB();
        return NextResponse.json(await list());
      } catch (err) {
        return fail(err, 500);
      }
    },

    async POST(request: Request) {
      try {
        await connectDB();
        const name = pickName(await request.json().catch(() => ({})));
        if (!name) return NextResponse.json({ error: `${label} name is required` }, { status: 400 });
        if (await model.findOne({ name: sameName(name) })) {
          return NextResponse.json({ error: `"${name}" already exists` }, { status: 409 });
        }
        const created = await model.create({ name });
        return NextResponse.json({ _id: created._id, name: created.name }, { status: 201 });
      } catch (err) {
        return fail(err);
      }
    },

    async PATCH(request: Request, id: string) {
      if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
      try {
        await connectDB();
        const name = pickName(await request.json().catch(() => ({})));
        if (!name) return NextResponse.json({ error: `${label} name is required` }, { status: 400 });
        const current = await model.findById(id);
        if (!current) return NextResponse.json({ error: "Not found" }, { status: 404 });
        if (current.name === name) return NextResponse.json({ _id: current._id, name });
        if (await model.findOne({ _id: { $ne: id }, name: sameName(name) })) {
          return NextResponse.json({ error: `"${name}" already exists` }, { status: 409 });
        }
        const oldName = current.name;
        current.name = name;
        await current.save();
        const tasksUpdated = await cfg.rename(oldName, name);
        return NextResponse.json({ _id: current._id, name, tasksUpdated });
      } catch (err) {
        return fail(err);
      }
    },

    async DELETE(id: string) {
      if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
      try {
        await connectDB();
        const doc = await model.findById(id);
        if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });
        const inUse = await cfg.usage(doc.name);
        if (inUse > 0) {
          return NextResponse.json(
            { error: `"${doc.name}" is used by ${inUse} task${inUse === 1 ? "" : "s"}. Change those first.` },
            { status: 409 }
          );
        }
        await doc.deleteOne();
        return NextResponse.json({ ok: true });
      } catch (err) {
        return fail(err, 500);
      }
    },
  };
}
