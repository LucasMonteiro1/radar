import type { NetworkEntry } from '../types';

export const buildCurlCommand = (request: NetworkEntry): string => {
  const parts: string[] = ['curl'];

  if (request.method !== 'GET') {
    parts.push(`-X ${request.method}`);
  }

  parts.push(`'${request.url}'`);

  if (request.requestHeaders) {
    Object.entries(request.requestHeaders).forEach(([key, value]) => {
      parts.push(`-H '${key}: ${value}'`);
    });
  }

  if (request.requestBody) {
    const body =
      typeof request.requestBody === 'string'
        ? request.requestBody
        : JSON.stringify(request.requestBody);
    parts.push(`-d '${body.replace(/'/g, "'\\''")}'`);
  }

  return parts.join(' \\\n  ');
};
