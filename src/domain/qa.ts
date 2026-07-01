import { z } from "zod";

export const QaIssueSchema = z.object({
  severity: z.enum(["error", "warning"]),
  code: z.string().min(1),
  message: z.string().min(1),
});

export const QaCritiqueSchema = z.object({
  pass: z.boolean(),
  issues: z.array(QaIssueSchema),
});

export type QaIssue = z.infer<typeof QaIssueSchema>;
export type QaCritique = z.infer<typeof QaCritiqueSchema>;
