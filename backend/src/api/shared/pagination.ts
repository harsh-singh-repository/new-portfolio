import { z } from "zod";

/**
 * Shared pagination contract.
 *
 * `pageSize` is capped so a crafted `?pageSize=100000` cannot be used to pull
 * the entire table in one request.
 */
export const MAX_PAGE_SIZE = 50;

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(MAX_PAGE_SIZE).default(12),
});

export type PaginationInput = z.infer<typeof paginationSchema>;

/** Translate page/pageSize into Prisma's skip/take. */
export function toPrismaRange(input: PaginationInput): { skip: number; take: number } {
  return {
    skip: (input.page - 1) * input.pageSize,
    take: input.pageSize,
  };
}
