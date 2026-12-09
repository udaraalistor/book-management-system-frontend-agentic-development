import { FormControl } from '@angular/forms';

import { isbn, isValidIsbn, normalizeIsbn } from './isbn';

describe('normalizeIsbn', () => {
  it('removes spaces and hyphens and upper-cases x', () => {
    expect(normalizeIsbn(' 978-0-13-235088-4 ')).toBe('9780132350884');
    expect(normalizeIsbn('0-8044-2957-x')).toBe('080442957X');
  });
});

describe('isValidIsbn', () => {
  it.each(['9780132350884', '9780441172719', '0441172717', '080442957X'])('accepts %s', (value) => {
    expect(isValidIsbn(value)).toBe(true);
  });

  it.each([
    ['an ISBN-13 with a wrong check digit', '9780132350885'],
    ['an ISBN-10 with a wrong check digit', '0441172718'],
    ['an X that is not last', '08044295X7'],
    ['too few digits', '12345'],
    ['too many digits', '97801323508840'],
    ['letters', 'ISBN9780132350884'],
    ['an empty value', ''],
  ])('rejects %s', (_case, value) => {
    expect(isValidIsbn(value)).toBe(false);
  });
});

describe('isbn validator', () => {
  it('accepts a valid ISBN written with spaces and hyphens', () => {
    expect(isbn(new FormControl('978 0-13-235088-4'))).toBeNull();
  });

  it('rejects an invalid ISBN', () => {
    expect(isbn(new FormControl('978-0-13-235088-5'))).toEqual({ isbn: true });
  });

  it('leaves an empty value to the required check', () => {
    expect(isbn(new FormControl(''))).toBeNull();
    expect(isbn(new FormControl('   '))).toBeNull();
  });
});
