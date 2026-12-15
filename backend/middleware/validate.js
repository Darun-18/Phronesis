import { AppError } from '../utils/errors.js';

export const validateBody = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return next(
      new AppError(
        result.error.issues[0]?.message || 'Validation failed',
        400,
        'VALIDATION_ERROR',
        result.error.issues
      )
    );
  }
  req.body = result.data;
  return next();
};
