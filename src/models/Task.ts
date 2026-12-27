import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { PRIORITIES, STATUSES } from "@/lib/constants";

const TaskSchema = new Schema(
  {
    jiraKey: { type: String, default: "", trim: true },
    details: { type: String, default: "", trim: true },
    priority: { type: String, enum: PRIORITIES, default: "Medium" },
    category: { type: String, default: "", trim: true },
    prNumber: { type: String, default: "", trim: true },
    status: { type: String, enum: STATUSES, default: "To Do" },
    mergedToMaster: { type: Boolean, default: false },
    comments: { type: String, default: "", trim: true },
  },
  { timestamps: true }
);

export type TaskDoc = InferSchemaType<typeof TaskSchema>;

export const TaskModel =
  mongoose.models.Task || mongoose.model("Task", TaskSchema);
