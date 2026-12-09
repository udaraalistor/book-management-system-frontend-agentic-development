import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../../../core/http/api-base-url';
import { Book, BookRequest } from '../model/book';
import { BookApiService } from './book-api.service';

const request: BookRequest = {
  title: 'Clean Code',
  description: null,
  author: 'Robert C. Martin',
  isbn: '9780132350884',
  price: 39.99,
};
const book: Book = { id: 1, ...request };

describe('BookApiService', () => {
  let api: BookApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api.test/api' },
      ],
    });
    api = TestBed.inject(BookApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('gets every book', async () => {
    const result = firstValueFrom(api.getAll());

    const call = http.expectOne('http://api.test/api/books');
    expect(call.request.method).toBe('GET');
    call.flush([book]);

    expect(await result).toEqual([book]);
  });

  it('creates a book with a POST of the request', async () => {
    const result = firstValueFrom(api.create(request));

    const call = http.expectOne('http://api.test/api/books');
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toEqual(request);
    call.flush(book, { status: 201, statusText: 'Created' });

    expect(await result).toEqual(book);
  });

  it('updates a book with a PUT to its URL', async () => {
    const result = firstValueFrom(api.update(1, request));

    const call = http.expectOne('http://api.test/api/books/1');
    expect(call.request.method).toBe('PUT');
    expect(call.request.body).toEqual(request);
    call.flush(book);

    expect(await result).toEqual(book);
  });

  it('deletes a book with a DELETE to its URL', async () => {
    const result = firstValueFrom(api.delete(1));

    const call = http.expectOne('http://api.test/api/books/1');
    expect(call.request.method).toBe('DELETE');
    call.flush(null, { status: 204, statusText: 'No Content' });

    expect(await result).toBeNull();
  });

  it('passes errors on unchanged', async () => {
    const result = firstValueFrom(api.getAll());

    http
      .expectOne('http://api.test/api/books')
      .flush({ detail: 'Unexpected error' }, { status: 500, statusText: 'Server Error' });

    await expect(result).rejects.toMatchObject({
      status: 500,
      error: { detail: 'Unexpected error' },
    });
  });
});
