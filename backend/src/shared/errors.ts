/** An error that knows which HTTP status it maps to; anything else becomes a 500. */
export class AppError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}
export const badRequest = (m: string) => new AppError(400, m);
export const unauthorized = (m = 'Authentication required') => new AppError(401, m);
export const forbidden = (m = 'Admin access required') => new AppError(403, m);
export const notFound = (m: string) => new AppError(404, m);
export const conflict = (m: string) => new AppError(409, m);
