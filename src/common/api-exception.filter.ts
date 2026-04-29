import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const body =
      exception instanceof HttpException
        ? exception.getResponse()
        : { code: 'INTERNAL_ERROR', message: 'Unexpected server error' };

    let code = 'INTERNAL_ERROR';
    let message = 'Unexpected server error';

    if (typeof body === 'object' && body !== null) {
      const payload = body as Record<string, unknown>;
      if (typeof payload.code === 'string') code = payload.code;
      if (typeof payload.message === 'string') message = payload.message;
      const validationMessages: unknown = payload.message;
      if (Array.isArray(validationMessages)) {
        code = 'VALIDATION_ERROR';
        const firstMessage: unknown = validationMessages.at(0);
        message =
          typeof firstMessage === 'string' ? firstMessage : 'Validation error';
      }
    } else if (typeof body === 'string') {
      message = body;
    }

    response.status(status).json({
      success: false,
      error: { code, message },
    });
  }
}
