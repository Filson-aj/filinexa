import { apiSuccess } from "@/lib/api";
export function GET() { return apiSuccess({ service: "filinexa-api", version: "v1", status: "ok" }); }
