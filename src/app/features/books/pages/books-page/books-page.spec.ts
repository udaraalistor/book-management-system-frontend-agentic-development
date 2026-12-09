import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';

import { BookApiService } from '../../data-access/book-api.service';
import { BooksStore } from '../../data-access/books.store';
import { Book, BookRequest } from '../../model/book';
import { BooksPage, TOAST_DURATION_MS } from './books-page';

const cleanCode: Book = {
  id: 1,
  title: 'Clean Code',
  description: null,
  author: 'Robert C. Martin',
  isbn: '9780132350884',
  price: 39.99,
};
const dune: Book = {
  id: 2,
  title: 'Dune',
  description: 'Science fiction set on the desert planet Arrakis.',
  author: 'Frank Herbert',
  isbn: '9780441172719',
  price: 12.5,
};

function failWith(status: number, body: unknown = null): Observable<never> {
  return throwError(() => new HttpErrorResponse({ status, error: body }));
}

/** Stands in for BookApiService under the real BooksStore. */
function createFakeApi() {
  return {
    getAll: vi.fn((): Observable<Book[]> => of([cleanCode, dune])),
    create: vi.fn((_request: BookRequest): Observable<Book> => of(dune)),
    update: vi.fn((_id: number, _request: BookRequest): Observable<Book> => of(dune)),
    delete: vi.fn((_id: number): Observable<void> => of(undefined)),
  };
}

describe('BooksPage', () => {
  let api: ReturnType<typeof createFakeApi>;
  let fixture: ComponentFixture<BooksPage>;
  let element: HTMLElement;

  async function open(): Promise<void> {
    fixture = TestBed.createComponent(BooksPage);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  }

  /** Lets pending promise callbacks run, then waits for Angular to re-render. */
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }

  function text(): string {
    return element.textContent ?? '';
  }

  function titles(): string[] {
    return Array.from(element.querySelectorAll('tbody .title')).map(
      (title) => title.textContent?.trim() ?? '',
    );
  }

  function toasts(): string[] {
    return Array.from(element.querySelectorAll('.toast')).map(
      (toast) => toast.textContent?.trim() ?? '',
    );
  }

  function dialog(): HTMLDialogElement {
    const found = element.querySelector('dialog');
    if (!found) {
      throw new Error('No dialog');
    }
    return found;
  }

  /** Clicks a button in the delete dialog and waits for what it starts to finish. */
  async function clickInDialog(name: string): Promise<void> {
    const button = Array.from(dialog().querySelectorAll('button')).find(
      (candidate) => candidate.textContent?.trim() === name,
    );
    if (!button) {
      throw new Error(`No button "${name}" in the dialog`);
    }
    button.click();
    await settle();
  }

  function field(name: string): HTMLInputElement | HTMLTextAreaElement {
    const found = element.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#book-${name}`);
    if (!found) {
      throw new Error(`No field ${name}`);
    }
    return found;
  }

  async function enter(name: string, value: string): Promise<void> {
    field(name).value = value;
    field(name).dispatchEvent(new Event('input'));
    field(name).dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  async function click(name: string): Promise<void> {
    const button = Array.from(element.querySelectorAll('button')).find(
      (candidate) =>
        candidate.getAttribute('aria-label') === name || candidate.textContent?.trim() === name,
    );
    if (!button) {
      throw new Error(`No button "${name}"`);
    }
    button.click();
    await fixture.whenStable();
  }

  async function enterNewBook(): Promise<void> {
    await enter('title', 'Refactoring');
    await enter('author', 'Martin Fowler');
    await enter('isbn', '978-0-13-475759-9');
    await enter('price', '47.99');
  }

  // jsdom has no modal dialogs and no scrolling: just enough of both for these tests.
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      if (this.open) {
        this.open = false;
        this.dispatchEvent(new Event('close'));
      }
    };
    Element.prototype.scrollIntoView = () => undefined;
  });

  afterAll(() => {
    delete (HTMLDialogElement.prototype as { showModal?: unknown }).showModal;
    delete (HTMLDialogElement.prototype as { close?: unknown }).close;
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  beforeEach(() => {
    api = createFakeApi();
    TestBed.configureTestingModule({
      imports: [BooksPage],
      providers: [BooksStore, { provide: BookApiService, useValue: api }],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads and lists the books when it opens, with their count', async () => {
    await open();

    expect(api.getAll).toHaveBeenCalledTimes(1);
    expect(titles()).toEqual(['Clean Code', 'Dune']);
    expect(element.querySelector('.count')?.textContent?.trim()).toBe('2');
  });

  it('shows "Loading books…" and placeholder rows until the first load finishes', async () => {
    const response = new Subject<Book[]>();
    api.getAll.mockReturnValue(response);
    await open();

    expect(text()).toContain('Loading books…');
    expect(element.querySelector('.skeleton')).not.toBeNull();
    expect(text()).not.toContain('No books yet');

    response.next([dune]);
    await settle();

    expect(text()).not.toContain('Loading books…');
    expect(element.querySelector('.skeleton')).toBeNull();
    expect(titles()).toEqual(['Dune']);
  });

  it('keeps the list on screen, not placeholders, while it reloads', async () => {
    api.getAll.mockReturnValue(of([]));
    await open();
    const reload = new Subject<Book[]>();
    api.getAll.mockReturnValue(reload);
    await enterNewBook();

    await click('Add book');

    expect(text()).toContain('Loading books…');
    expect(text()).toContain('No books yet.');
    expect(element.querySelector('.skeleton')).toBeNull();

    reload.next([dune]);
    await settle();
    expect(titles()).toEqual(['Dune']);
  });

  it('shows the load error with Retry, and Retry loads again', async () => {
    api.getAll.mockReturnValue(failWith(0));
    await open();

    expect(text()).toContain(
      "Can't reach the server. Check that the backend is running on port 8080.",
    );
    expect(titles()).toEqual([]);

    api.getAll.mockReturnValue(of([cleanCode]));
    await click('Retry');

    expect(text()).not.toContain("Can't reach the server");
    expect(titles()).toEqual(['Clean Code']);
  });

  it('adds a book, reloads the list, clears the form and confirms with a toast', async () => {
    await open();
    await enterNewBook();

    await click('Add book');

    expect(api.create).toHaveBeenCalledWith({
      title: 'Refactoring',
      description: null,
      author: 'Martin Fowler',
      isbn: '9780134757599',
      price: 47.99,
    });
    expect(api.getAll).toHaveBeenCalledTimes(2);
    expect(field('title').value).toBe('');
    expect(field('isbn').value).toBe('');
    expect(element.querySelector('#book-title-message')).toBeNull();
    expect(toasts()).toEqual(['"Refactoring" was added.']);
  });

  it('hides a toast after a few seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await open();
    await enterNewBook();
    await click('Add book');
    expect(toasts()).toHaveLength(1);

    vi.advanceTimersByTime(TOAST_DURATION_MS);
    await fixture.whenStable();

    expect(toasts()).toEqual([]);
  });

  it('edits a book: fills the form, highlights the row, saves and returns to add mode', async () => {
    await open();

    await click('Edit Dune');

    expect(element.querySelector('h2')?.textContent?.trim()).toBe('Edit book');
    expect(field('title').value).toBe('Dune');
    expect(document.activeElement).toBe(field('title'));
    expect(element.querySelector('tr.editing .title')?.textContent?.trim()).toBe('Dune');

    await enter('price', '15');
    await click('Save changes');

    expect(api.update).toHaveBeenCalledWith(2, {
      title: 'Dune',
      description: 'Science fiction set on the desert planet Arrakis.',
      author: 'Frank Herbert',
      isbn: '9780441172719',
      price: 15,
    });
    expect(element.querySelector('h2')?.textContent?.trim()).toBe('Add book');
    expect(field('title').value).toBe('');
    expect(element.querySelector('tr.editing')).toBeNull();
    expect(toasts()).toEqual(['"Dune" was updated.']);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Edit Dune');
  });

  it('cancelling an edit returns to add mode without saving, and focus to the row', async () => {
    await open();
    await click('Edit Dune');

    await click('Cancel');

    expect(element.querySelector('h2')?.textContent?.trim()).toBe('Add book');
    expect(api.update).not.toHaveBeenCalled();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Edit Dune');
  });

  it('shows a duplicate ISBN under the ISBN field and keeps what the user typed', async () => {
    api.create.mockReturnValue(
      failWith(409, {
        detail: 'A book with ISBN 9780134757599 already exists',
        errors: { isbn: 'A book with this ISBN already exists.' },
      }),
    );
    await open();
    await enterNewBook();

    await click('Add book');

    expect(element.querySelector('#book-isbn-message')?.textContent?.trim()).toBe(
      'A book with this ISBN already exists.',
    );
    expect(field('isbn').value).toBe('978-0-13-475759-9');
    expect(field('title').value).toBe('Refactoring');
  });

  it('asks in a dialog before deleting, then deletes, reloads and confirms', async () => {
    await open();
    api.getAll.mockReturnValue(of([cleanCode]));

    await click('Delete Dune');

    expect(dialog().open).toBe(true);
    expect(dialog().querySelector('h2')?.textContent?.trim()).toBe('Delete "Dune"?');
    expect(api.delete).not.toHaveBeenCalled();

    await clickInDialog('Delete book');

    expect(dialog().open).toBe(false);
    expect(api.delete).toHaveBeenCalledWith(2);
    expect(titles()).toEqual(['Clean Code']);
    expect(toasts()).toEqual(['"Dune" was deleted.']);
    expect(document.activeElement?.id).toBe('books-heading');
  });

  it('keeps the book when the user cancels the dialog', async () => {
    await open();
    await click('Delete Dune');

    await clickInDialog('Cancel');

    expect(dialog().open).toBe(false);
    expect(dialog().textContent?.trim()).toBe('');
    expect(api.delete).not.toHaveBeenCalled();
    expect(titles()).toEqual(['Clean Code', 'Dune']);
  });

  it('returns the form to add mode when the book in it is deleted', async () => {
    await open();
    await click('Edit Dune');
    await click('Delete Dune');

    await clickInDialog('Delete book');

    expect(element.querySelector('h2')?.textContent?.trim()).toBe('Add book');
  });

  it('shows a failed delete above the list, without a toast', async () => {
    api.delete.mockReturnValue(failWith(500, { detail: 'Unexpected error' }));
    await open();
    await click('Delete Dune');

    await clickInDialog('Delete book');

    expect(element.querySelector('.notice')?.textContent?.trim()).toBe(
      'Something went wrong. Please try again.',
    );
    expect(titles()).toEqual(['Clean Code', 'Dune']);
    expect(toasts()).toEqual([]);
  });
});
