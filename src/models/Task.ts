import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { CATEGORIES, PRIORITIES, STATUSES } from "@/lib/constants";

const TaskSchema = new Schema(
  {
    jiraKey: { type: String, default: "", trim: true },
    details: { type: String, default: "", trim: true },
    priority: { type: String, enum: PRIORITIES, default: "Medium" },
    category: { type: String, enum: CATEGORIES, default: "Feature" },
    prNumber: { type: String, default: "", trim: true },
    status: { type: String, enum: STATUSES, default: "To Do" },
    mergedToMaster: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export type TaskDoc = InferSchemaType<typeof TaskSchema>;

export const TaskModel =
  mongoose.models.Task || mongoose.model("Task", TaskSchema);
