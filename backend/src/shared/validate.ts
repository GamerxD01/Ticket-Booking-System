import { ZodSchema } from 'zod';
import { badRequest } from './errors';

/** Parses input with a zod schema, turning the first issue into a readable 400. */
export function validate<T>(schema: ZodSchema<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue.path.join('.');
    throw badRequest(field ? `${field}: ${issue.message}` : issue.message);
  }
  return result.data;
}
