import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';

interface ApiSuccessEnvelope {
  success: true;
  data: unknown;
}

@Injectable()
export class ApiResponseInterceptor implements NestInterceptor {
  intercept(
    _context: ExecutionContext,
    next: CallHandler<unknown>,
  ): Observable<ApiSuccessEnvelope> {
    return next
      .handle()
      .pipe(map((data: unknown) => ({ success: true, data })));
  }
}
