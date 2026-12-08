export class AppError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = 'AppError';
    this.status = status;
  }
}

// Expected errors pass through as they are. Anything else gets wrapped with what we were doing,
// and the original stays on `cause`, so the error handler logs both.
export function addContext(err: unknown, message: string): Error {
  if (err instanceof AppError) return err;
  return new Error(message, { cause: err });
}
