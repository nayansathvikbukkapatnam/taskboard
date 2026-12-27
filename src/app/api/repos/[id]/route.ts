import { repos } from "@/lib/lists";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  return repos.PATCH(request, (await params).id);
}

export async function DELETE(_request: Request, { params }: Ctx) {
  return repos.DELETE((await params).id);
}
