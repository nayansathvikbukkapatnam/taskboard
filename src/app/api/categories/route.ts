import { categories } from "@/lib/lists";

export const GET = () => categories.GET();
export const POST = (request: Request) => categories.POST(request);
