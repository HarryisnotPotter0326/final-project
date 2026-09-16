import { HttpEvent, HttpRequest } from '@angular/common/http';
import { Observable, isObservable, of } from 'rxjs';

export type MockRoute = {
  method: string;
  path: string | RegExp; // 支援 RegExp
  handler: (request: HttpRequest<unknown>) => HttpEvent<unknown> | Observable<HttpEvent<unknown>>;
};

const normalizePath = (url: string): string => {
  try {
    return new URL(url, window.location.origin).pathname;
  } catch {
    return url;
  }
};

export const findMockRoute = (request: HttpRequest<unknown>, routes: MockRoute[]): MockRoute | undefined => {
  const path = normalizePath(request.url);

  return routes.find((route) => {
    if (route.method !== request.method) return false;

    if (route.path instanceof RegExp) {
      return route.path.test(path);
    }

    return route.path === path;
  });
};

export const toObservable = (
  result: HttpEvent<unknown> | Observable<HttpEvent<unknown>>,
): Observable<HttpEvent<unknown>> => {
  return isObservable(result) ? result : of(result);
};