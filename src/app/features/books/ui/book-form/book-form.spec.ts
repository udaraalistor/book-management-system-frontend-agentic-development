import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Book, BookRequest } from '../../model/book';
import { BookForm } from './book-form';

const dune: Book = {
  id: 2,
  title: 'Dune',
  description: 'Science fiction set on the desert planet Arrakis.',
  author: 'Frank Herbert',
  isbn: '9780441172719',
  price: 12.5,
};

type Field = 'title' | 'author' | 'isbn' | 'price' | 'description';

describe('BookForm', () => {
  let fixture: ComponentFixture<BookForm>;
  let element: HTMLElement;
  let saved: BookRequest[];
  let cancelCount: number;

  function query<T extends Element>(selector: string): T {
    const found = element.querySelector<T>(selector);
    if (!found) {
      throw new Error(`Nothing matches ${selector}`);
    }
    return found;
  }

  function field(name: Field): HTMLInputElement | HTMLTextAreaElement {
    return query(`#book-${name}`);
  }

  function messageOf(name: Field): string | null {
    return element.querySelector(`#book-${name}-message`)?.textContent?.trim() ?? null;
  }

  function button(text: string): HTMLButtonElement | undefined {
    return Array.from(element.querySelectorAll('button')).find(
      (candidate) => candidate.textContent?.trim() === text,
    );
  }

  /** Types into a field and leaves it, as a user would. */
  async function enter(name: Field, value: string): Promise<void> {
    const control = field(name);
    control.value = value;
    control.dispatchEvent(new Event('input'));
    control.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  async function enterValidBook(): Promise<void> {
    await enter('title', '  Dune  ');
    await enter('author', ' Frank Herbert ');
    await enter('isbn', '978-0-441-17271-9');
    await enter('price', '12.5');
    await enter('description', '   ');
  }

  async function click(text: string): Promise<void> {
    const found = button(text);
    if (!found) {
      throw new Error(`No button "${text}"`);
    }
    found.click();
    await fixture.whenStable();
  }

  async function setInput(name: 'book' | 'saving' | 'serverError', value: unknown): Promise<void> {
    fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BookForm] }).compileComponents();
    fixture = TestBed.createComponent(BookForm);
    element = fixture.nativeElement as HTMLElement;
    saved = [];
    cancelCount = 0;
    fixture.componentInstance.save.subscribe((request) => saved.push(request));
    fixture.componentInstance.cancelEdit.subscribe(() => cancelCount++);
    await fixture.whenStable();
  });

  it('starts in add mode with empty fields', () => {
    expect(query('h2').textContent?.trim()).toBe('Add book');
    expect(button('Add book')).toBeDefined();
    expect(button('Cancel')).toBeUndefined();
    expect(field('title').value).toBe('');
    expect(field('price').value).toBe('');
  });

  it('emits save with the request normalised as the server would', async () => {
    await enterValidBook();

    await click('Add book');

    expect(saved).toEqual([
      {
        title: 'Dune',
        description: null,
        author: 'Frank Herbert',
        isbn: '9780441172719',
        price: 12.5,
      },
    ]);
  });

  it('shows a message only once the field has been touched', async () => {
    expect(messageOf('title')).toBeNull();

    await enter('title', '');

    expect(messageOf('title')).toBe('Title is required.');
    expect(field('title').getAttribute('aria-invalid')).toBe('true');
    expect(messageOf('author')).toBeNull();
  });

  it('marks every field touched on an invalid submit and emits nothing', async () => {
    await click('Add book');

    expect(messageOf('title')).toBe('Title is required.');
    expect(messageOf('author')).toBe('Author is required.');
    expect(messageOf('isbn')).toBe('ISBN is required.');
    expect(messageOf('price')).toBe('Price is required.');
    expect(messageOf('description')).toBeNull();
    expect(saved).toEqual([]);
  });

  it.each<[Field, string, string]>([
    ['title', 'x'.repeat(256), 'Title must be 255 characters or fewer.'],
    ['author', '   ', 'Author is required.'],
    ['author', 'x'.repeat(256), 'Author must be 255 characters or fewer.'],
    ['isbn', '978-0-13-235088-5', 'ISBN must be a valid ISBN-10 or ISBN-13.'],
    ['isbn', '12345', 'ISBN must be a valid ISBN-10 or ISBN-13.'],
    ['price', '-1', 'Price cannot be negative.'],
    ['price', '1.234', 'Price must be at most 99,999,999.99 with up to 2 decimal places.'],
    ['price', '100000000', 'Price must be at most 99,999,999.99 with up to 2 decimal places.'],
    ['description', 'x'.repeat(1001), 'Description must be 1,000 characters or fewer.'],
  ])('shows the spec message for %s %j', async (name, value, message) => {
    await enter(name, value);

    expect(messageOf(name)).toBe(message);
  });

  it('accepts a price of 0 and the largest price', async () => {
    await enter('price', '0');
    expect(messageOf('price')).toBeNull();

    await enter('price', '99999999.99');
    expect(messageOf('price')).toBeNull();
  });

  it('fills the form in edit mode and clears it on returning to add mode', async () => {
    await setInput('book', dune);

    expect(query('h2').textContent?.trim()).toBe('Edit book');
    expect(field('title').value).toBe('Dune');
    expect(field('author').value).toBe('Frank Herbert');
    expect(field('isbn').value).toBe('9780441172719');
    expect(field('price').value).toBe('12.5');
    expect(field('description').value).toBe('Science fiction set on the desert planet Arrakis.');
    expect(button('Save changes')).toBeDefined();
    expect(button('Cancel')).toBeDefined();

    await setInput('book', null);

    expect(query('h2').textContent?.trim()).toBe('Add book');
    expect(field('title').value).toBe('');
    expect(button('Cancel')).toBeUndefined();
  });

  it('emits the edited values on Save changes', async () => {
    await setInput('book', dune);
    await enter('price', '15');

    await click('Save changes');

    expect(saved).toEqual([
      {
        title: 'Dune',
        description: 'Science fiction set on the desert planet Arrakis.',
        author: 'Frank Herbert',
        isbn: '9780441172719',
        price: 15,
      },
    ]);
  });

  it('emits cancelEdit when Cancel is clicked', async () => {
    await setInput('book', dune);

    await click('Cancel');

    expect(cancelCount).toBe(1);
    expect(saved).toEqual([]);
  });

  it('shows a server field error under its field and keeps what the user typed', async () => {
    await enterValidBook();

    await setInput('serverError', {
      message: 'A book with ISBN 9780441172719 already exists',
      fieldErrors: { isbn: 'A book with this ISBN already exists.' },
    });

    expect(messageOf('isbn')).toBe('A book with this ISBN already exists.');
    expect(field('isbn').value).toBe('978-0-441-17271-9');
    expect(element.querySelector('.form-message')).toBeNull();
  });

  it('shows a server error that has no field errors above the buttons', async () => {
    await setInput('serverError', {
      message: "Can't reach the server. Check that the backend is running on port 8080.",
      fieldErrors: {},
    });

    expect(query('.form-message').textContent?.trim()).toBe(
      "Can't reach the server. Check that the backend is running on port 8080.",
    );
  });

  it('disables the submit button while saving', async () => {
    await enterValidBook();
    await setInput('saving', true);

    expect(button('Add book')?.disabled).toBe(true);
    await click('Add book');
    expect(saved).toEqual([]);
  });

  it('reset() clears the fields and their messages', async () => {
    await enterValidBook();
    await enter('title', '');

    fixture.componentInstance.reset();
    await fixture.whenStable();

    expect(field('title').value).toBe('');
    expect(field('isbn').value).toBe('');
    expect(messageOf('title')).toBeNull();
  });
});
