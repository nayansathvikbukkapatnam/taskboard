import { managedList } from "./managedList";
import { CategoryModel } from "@/models/Category";
import { RepoModel } from "@/models/Repo";
import { TaskModel } from "@/models/Task";
import { DEFAULT_CATEGORIES, DEFAULT_REPOS } from "./constants";

export const categories = managedList({
  model: CategoryModel,
  defaults: DEFAULT_CATEGORIES,
  label: "Category",
  usage: (name) => TaskModel.countDocuments({ category: name }),
  rename: async (oldName, newName) => {
    const r = await TaskModel.updateMany({ category: oldName }, { $set: { category: newName } });
    return r.modifiedCount;
  },
});

export const repos = managedList({
  model: RepoModel,
  defaults: DEFAULT_REPOS,
  label: "Repository",
  usage: (name) => TaskModel.countDocuments({ "prs.repo": name }),
  rename: async (oldName, newName) => {
    const r = await TaskModel.updateMany(
      { "prs.repo": oldName },
      { $set: { "prs.$[p].repo": newName } },
      { arrayFilters: [{ "p.repo": oldName }] }
    );
    return r.modifiedCount;
  },
});
