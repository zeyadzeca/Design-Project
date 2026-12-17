import { badRequest } from '../../../shared/errors/AppError';

export function parseExternalDate(value: unknown, field: string): Date {
  if (typeof value !== 'string' || !value.trim()) {
    throw badRequest(`Missing ${field}`);
  }
  const text = value.trim();
  const hasOffset = /(Z|[+-]\d{2}:?\d{2})$/i.test(text);
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(text);
  const date = new Date(hasOffset || isDateOnly ? text : `${text}Z`);
  if (Number.isNaN(date.getTime())) {
    throw badRequest(`Invalid ${field}: ${text}`);
  }
  return date;
}

export function toJsonObject(payload: string | Record<string, unknown>): Record<string, unknown> {
  if (typeof payload !== 'string') return payload;
  try {
    const parsed = JSON.parse(payload);
    if (parsed && typeof parsed === 'object') return parsed as Record<string, unknown>;
  } catch {
    
  }
  throw badRequest('Payload is not valid JSON');
}

export function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}