import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';

import { GENERIC_ERROR_MESSAGE, UNREACHABLE_MESSAGE } from '../../../core/http/api-error';
import { Book, BookRequest } from '../model/book';
import { BookApiService } from './book-api.service';
import { BOOK_GONE_MESSAGE, BooksStore } from './books.store';

const cleanCode: Book = {
  id: 1,
  title: 'Clean Code',
  description: null,
  author: 'Robert C. Martin',
  isbn: '9780132350884',
  price: 39.99,
};
const request: BookRequest = {
  title: 'Dune',
  description: 'Science fiction set on the desert planet Arrakis.',
  author: 'Frank Herbert',
  isbn: '9780441172719',
  price: 12.5,
};
const dune: Book = { id: 2, ...request };

function failWith(status: number, body: unknown = null): Observable<never> {
  return throwError(() => new HttpErrorResponse({ status, error: body }));
}

/** Stands in for BookApiService: every call succeeds unless a test says otherwise. */
function createFakeApi() {
  return {
    getAll: vi.fn((): Observable<Book[]> => of([cleanCode, dune])),
    create: vi.fn((_request: BookRequest): Observable<Book> => of(dune)),
    update: vi.fn((_id: number, _request: BookRequest): Observable<Book> => of(dune)),
    delete: vi.fn((_id: number): Observable<void> => of(undefined)),
  };
}

describe('BooksStore', () => {
  let api: ReturnType<typeof createFakeApi>;
  let store: BooksStore;

  beforeEach(() => {
    api = createFakeApi();
    TestBed.configureTestingModule({
      providers: [BooksStore, { provide: BookApiService, useValue: api }],
    });
    store = TestBed.inject(BooksStore);
  });

  describe('load', () => {
    it('stores the books and shows loading while it waits', async () => {
      const response = new Subject<Book[]>();
      api.getAll.mockReturnValue(response);

      const done = store.load();
      expect(store.loading()).toBe(true);
      expect(store.loaded()).toBe(false);
      response.next([cleanCode]);
      await done;

      expect(store.loading()).toBe(false);
      expect(store.loaded()).toBe(true);
      expect(store.books()).toEqual([cleanCode]);
      expect(store.loadError()).toBeNull();
    });

    it('sets loadError when the server is unreachable, and clears it on the next load', async () => {
      api.getAll.mockReturnValue(failWith(0));
      await store.load();
      expect(store.loadError()).toBe(UNREACHABLE_MESSAGE);
      expect(store.loading()).toBe(false);
      expect(store.loaded()).toBe(false);

      api.getAll.mockReturnValue(of([cleanCode]));
      await store.load();
      expect(store.loadError()).toBeNull();
      expect(store.loaded()).toBe(true);
      expect(store.books()).toEqual([cleanCode]);
    });

    it('keeps the newest list when an older load finishes last', async () => {
      const older = new Subject<Book[]>();
      const newer = new Subject<Book[]>();
      api.getAll.mockReturnValueOnce(older).mockReturnValueOnce(newer);

      const first = store.load();
      const second = store.load();
      newer.next([dune]);
      older.next([cleanCode, dune]);
      await Promise.all([first, second]);

      expect(store.books()).toEqual([dune]);
      expect(store.loading()).toBe(false);
    });
  });

  describe('editing', () => {
    it('startEdit puts the book in the form, and cancelEdit returns to add mode', () => {
      store.startEdit(dune);
      expect(store.editing()).toBe(dune);
      expect(store.editingId()).toBe(2);

      store.cancelEdit();
      expect(store.editing()).toBeNull();
      expect(store.editingId()).toBeNull();
    });

    it('clears the save and delete errors', async () => {
      api.create.mockReturnValue(failWith(500));
      await store.save(request);
      expect(store.saveError()).not.toBeNull();

      store.startEdit(dune);
      expect(store.saveError()).toBeNull();

      api.delete.mockReturnValue(failWith(500));
      await store.delete(cleanCode);
      expect(store.deleteError()).not.toBeNull();

      store.cancelEdit();
      expect(store.deleteError()).toBeNull();
    });
  });

  describe('save', () => {
    it('creates a book in add mode, reloads the list and resolves true', async () => {
      const response = new Subject<Book>();
      api.create.mockReturnValue(response);

      const result = store.save(request);
      expect(store.saving()).toBe(true);
      response.next(dune);

      expect(await result).toBe(true);
      expect(api.create).toHaveBeenCalledWith(request);
      expect(api.getAll).toHaveBeenCalledTimes(1);
      expect(store.books()).toEqual([cleanCode, dune]);
      expect(store.saving()).toBe(false);
    });

    it('updates the book being edited and returns to add mode', async () => {
      store.startEdit(dune);

      expect(await store.save(request)).toBe(true);

      expect(api.update).toHaveBeenCalledWith(2, request);
      expect(api.create).not.toHaveBeenCalled();
      expect(store.editing()).toBeNull();
      expect(api.getAll).toHaveBeenCalledTimes(1);
    });

    it('keeps the field errors of a 409 and stays in edit mode', async () => {
      store.startEdit(dune);
      api.update.mockReturnValue(
        failWith(409, {
          detail: 'A book with ISBN 9780132350884 already exists',
          errors: { isbn: 'A book with this ISBN already exists.' },
        }),
      );

      expect(await store.save(request)).toBe(false);

      expect(store.saveError()).toEqual({
        status: 409,
        message: 'A book with ISBN 9780132350884 already exists',
        fieldErrors: { isbn: 'A book with this ISBN already exists.' },
      });
      expect(store.editing()).toBe(dune);
      expect(store.saving()).toBe(false);
      expect(api.getAll).not.toHaveBeenCalled();
    });

    it('explains a 404 in book terms', async () => {
      store.startEdit(dune);
      api.update.mockReturnValue(failWith(404, { detail: 'Book with id 2 not found' }));

      await store.save(request);

      expect(store.saveError()?.message).toBe(BOOK_GONE_MESSAGE);
    });
  });

  describe('delete', () => {
    it('deletes the book, reloads the list and resolves true', async () => {
      api.getAll.mockReturnValue(of([dune]));

      expect(await store.delete(cleanCode)).toBe(true);

      expect(api.delete).toHaveBeenCalledWith(1);
      expect(store.books()).toEqual([dune]);
      expect(store.deleteError()).toBeNull();
    });

    it('leaves edit mode when the deleted book was in the form', async () => {
      store.startEdit(cleanCode);

      await store.delete(cleanCode);

      expect(store.editing()).toBeNull();
    });

    it('stays in edit mode when another book was deleted', async () => {
      store.startEdit(dune);

      await store.delete(cleanCode);

      expect(store.editing()).toBe(dune);
    });

    it('after a 404, reports that the book is gone, leaves edit mode, reloads and resolves false', async () => {
      store.startEdit(cleanCode);
      api.delete.mockReturnValue(failWith(404, { detail: 'Book with id 1 not found' }));
      api.getAll.mockReturnValue(of([dune]));

      expect(await store.delete(cleanCode)).toBe(false);

      expect(store.deleteError()).toBe(BOOK_GONE_MESSAGE);
      expect(store.editing()).toBeNull();
      expect(store.books()).toEqual([dune]);
    });

    it('after any other failure, reports it, keeps the list as it was and resolves false', async () => {
      api.delete.mockReturnValue(failWith(500, { detail: 'Unexpected error' }));

      expect(await store.delete(cleanCode)).toBe(false);

      expect(store.deleteError()).toBe(GENERIC_ERROR_MESSAGE);
      expect(api.getAll).not.toHaveBeenCalled();
    });
  });
});
