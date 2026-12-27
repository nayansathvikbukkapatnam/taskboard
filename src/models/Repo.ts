import mongoose, { Schema } from "mongoose";

const RepoSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
  },
  { timestamps: true }
);

export const RepoModel = mongoose.models.Repo || mongoose.model("Repo", RepoSchema);
