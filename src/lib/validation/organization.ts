import { z } from "zod";

export const organizationIdSchema = z.string().min(1).max(64);
export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(2).max(60),
}).strict();
