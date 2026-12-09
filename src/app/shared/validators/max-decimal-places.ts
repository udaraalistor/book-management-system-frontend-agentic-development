import { ValidatorFn } from '@angular/forms';

/**
 * Fails with `maxDecimalPlaces` when a number has more than `places` decimal places. An empty
 * value passes, so pair it with a required check.
 */
export function maxDecimalPlaces(places: number): ValidatorFn {
  return (control) => {
    const value: unknown = control.value;
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const actual = decimalPlaces(Number(value));
    return actual > places ? { maxDecimalPlaces: { max: places, actual } } : null;
  };
}

/** Decimal places of a number as JavaScript prints it: 1.25 has 2, 1e-7 has 7. */
function decimalPlaces(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const [mantissa, exponent = '0'] = value.toString().split('e');
  const fraction = mantissa.split('.')[1] ?? '';
  return Math.max(0, fraction.length - Number(exponent));
}
