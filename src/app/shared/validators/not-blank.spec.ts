import { FormControl } from '@angular/forms';

import { notBlank } from './not-blank';

describe('notBlank', () => {
  it.each(['Dune', '  Dune  '])('accepts %j', (value) => {
    expect(notBlank(new FormControl(value))).toBeNull();
  });

  it.each(['', '   ', '\n\t', null])('rejects %j', (value) => {
    expect(notBlank(new FormControl(value))).toEqual({ notBlank: true });
  });
});
