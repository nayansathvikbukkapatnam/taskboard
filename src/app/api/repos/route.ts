import { repos } from "@/lib/lists";

export const GET = () => repos.GET();
export const POST = (request: Request) => repos.POST(request);
