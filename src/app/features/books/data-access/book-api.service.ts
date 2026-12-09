import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../../../core/http/api-base-url';
import { Book, BookRequest } from '../model/book';

/** HTTP calls to `/api/books` (spec §7.4). Holds no state and passes errors on unchanged. */
@Injectable({ providedIn: 'root' })
export class BookApiService {
  private readonly http = inject(HttpClient);
  private readonly booksUrl = `${inject(API_BASE_URL)}/books`;

  getAll(): Observable<Book[]> {
    return this.http.get<Book[]>(this.booksUrl);
  }

  create(request: BookRequest): Observable<Book> {
    return this.http.post<Book>(this.booksUrl, request);
  }

  update(id: number, request: BookRequest): Observable<Book> {
    return this.http.put<Book>(`${this.booksUrl}/${id}`, request);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.booksUrl}/${id}`);
  }
}
