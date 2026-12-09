import { FormControl } from '@angular/forms';

import { maxDecimalPlaces } from './max-decimal-places';

describe('maxDecimalPlaces', () => {
  const twoPlaces = maxDecimalPlaces(2);

  it.each([0, 12, 12.5, 39.99, 99999999.99, null])('accepts %j', (value) => {
    expect(twoPlaces(new FormControl(value))).toBeNull();
  });

  it.each([
    [1.234, 3],
    [0.001, 3],
    [1e-7, 7],
  ])('rejects %j, which has %i decimal places', (value, actual) => {
    expect(twoPlaces(new FormControl(value))).toEqual({ maxDecimalPlaces: { max: 2, actual } });
  });
});
