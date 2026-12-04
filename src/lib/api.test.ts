import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { apiErrorFrom } from "@/lib/api";

describe("API error mapping", () => {
  it("maps database uniqueness conflicts to a stable 409 without leaking database details", async () => {
    const response = apiErrorFrom(new Prisma.PrismaClientKnownRequestError("unique index contains internal details", { code: "P2002", clientVersion: "6.19.3" }));
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({ data: null, error: { code: "CONFLICT", message: "A record with these details already exists." } });
  });
});
