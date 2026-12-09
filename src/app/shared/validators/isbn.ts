import { AbstractControl, ValidationErrors } from '@angular/forms';

/**
 * Normalises an ISBN the way the server does: removes spaces and hyphens and upper-cases a final
 * `x`. "978-0-13-235088-4" becomes "9780132350884".
 */
export function normalizeIsbn(value: string): string {
  return value.replace(/[\s-]/g, '').toUpperCase();
}

/**
 * Whether a normalised value is a valid ISBN-10 (9 digits, then a digit or `X`) or ISBN-13
 * (13 digits), check digit included.
 */
export function isValidIsbn(value: string): boolean {
  if (/^\d{9}[\dX]$/.test(value)) {
    return isbn10Sum(value) % 11 === 0;
  }
  if (/^\d{13}$/.test(value)) {
    return isbn13Sum(value) % 10 === 0;
  }
  return false;
}

/**
 * Fails with `isbn` unless the value, ignoring spaces and hyphens, is a valid ISBN. An empty value
 * passes, so pair it with a required check.
 */
export function isbn(control: AbstractControl): ValidationErrors | null {
  const value: unknown = control.value;
  if (typeof value !== 'string' || value.trim() === '') {
    return null;
  }
  return isValidIsbn(normalizeIsbn(value)) ? null : { isbn: true };
}

/** Digits weighted 10 down to 1; `X` counts as 10. */
function isbn10Sum(value: string): number {
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += (value[i] === 'X' ? 10 : Number(value[i])) * (10 - i);
  }
  return sum;
}

/** Digits weighted 1, 3, 1, 3, … */
function isbn13Sum(value: string): number {
  let sum = 0;
  for (let i = 0; i < 13; i++) {
    sum += Number(value[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return sum;
}
