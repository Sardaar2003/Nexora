import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { ZodError } from 'zod';

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  const requestId = (req as any).requestId || `REQ-${Math.floor(100000 + Math.random() * 900000)}`;

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.errorCode,
        message: err.message,
        requestId,
        fields: err.fields,
      },
    });
  }

  // Handle Zod Validation Errors cleanly as 400 Bad Request
  if (err instanceof ZodError || err.name === 'ZodError') {
    const firstIssue = err.issues?.[0];
    const message = firstIssue ? firstIssue.message : 'Validation failed. Please check input parameters.';

    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message,
        requestId,
        fields: err.issues,
      },
    });
  }

  logger.error(`Unhandled Exception [${requestId}]: ${err.stack || err.message}`);

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected internal error occurred. Please try again later.',
      requestId,
    },
  });
}
