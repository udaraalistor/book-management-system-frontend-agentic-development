import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Fails with `notBlank` when the value is empty, only whitespace, or not text. */
export function notBlank(control: AbstractControl): ValidationErrors | null {
  const value: unknown = control.value;
  return typeof value === 'string' && value.trim().length > 0 ? null : { notBlank: true };
}
