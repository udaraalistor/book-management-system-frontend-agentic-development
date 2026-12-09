import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ApiError, toApiError } from '../../../core/http/api-error';
import { Book, BookRequest } from '../model/book';
import { BookApiService } from './book-api.service';

/** Replaces the API's detail when the book is gone (spec §7.6). */
export const BOOK_GONE_MESSAGE = 'This book no longer exists. It may have been deleted.';

/**
 * State and actions of the books feature (architecture.md §4.4). It's provided in the feature
 * route, so it lives only while the feature is loaded. Components read its signals and change
 * state only through its actions. It never touches the DOM.
 */
@Injectable()
export class BooksStore {
  private readonly api = inject(BookApiService);

  private readonly _books = signal<readonly Book[]>([]);
  private readonly _loading = signal(false);
  private readonly _loadError = signal<string | null>(null);
  private readonly _deleteError = signal<string | null>(null);
  private readonly _editing = signal<Book | null>(null);
  private readonly _saving = signal(false);
  private readonly _saveError = signal<ApiError | null>(null);

  /** Counts loads, so a slow earlier response can't overwrite a newer one. */
  private loadCount = 0;

  readonly books = this._books.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly loadError = this._loadError.asReadonly();
  readonly deleteError = this._deleteError.asReadonly();
  readonly editing = this._editing.asReadonly();
  readonly saving = this._saving.asReadonly();
  readonly saveError = this._saveError.asReadonly();
  readonly editingId = computed(() => this._editing()?.id ?? null);

  async load(): Promise<void> {
    const thisLoad = ++this.loadCount;
    this._loading.set(true);
    this._loadError.set(null);
    try {
      const books = await firstValueFrom(this.api.getAll());
      if (thisLoad === this.loadCount) {
        this._books.set(books);
      }
    } catch (error) {
      if (thisLoad === this.loadCount) {
        this._loadError.set(toApiError(error).message);
      }
    } finally {
      if (thisLoad === this.loadCount) {
        this._loading.set(false);
      }
    }
  }

  startEdit(book: Book): void {
    this._editing.set(book);
    this.clearActionErrors();
  }

  cancelEdit(): void {
    this._editing.set(null);
    this.clearActionErrors();
  }

  /**
   * Updates the book being edited, or creates one in add mode. On success it leaves edit mode,
   * reloads the list and resolves `true`; on failure it sets `saveError` and resolves `false`.
   */
  async save(request: BookRequest): Promise<boolean> {
    this.clearActionErrors();
    this._saving.set(true);
    try {
      const editing = this._editing();
      await firstValueFrom(
        editing ? this.api.update(editing.id, request) : this.api.create(request),
      );
      this._editing.set(null);
      await this.load();
      return true;
    } catch (error) {
      this._saveError.set(toBookError(error));
      return false;
    } finally {
      this._saving.set(false);
    }
  }

  /**
   * Deletes the book, reloads the list, and leaves edit mode if that book was in the form. A 404
   * means the book is already gone, so after reporting it the store carries on the same way.
   */
  async delete(book: Book): Promise<void> {
    this.clearActionErrors();
    try {
      await firstValueFrom(this.api.delete(book.id));
    } catch (error) {
      const bookError = toBookError(error);
      this._deleteError.set(bookError.message);
      if (bookError.status !== 404) {
        return;
      }
    }
    if (this._editing()?.id === book.id) {
      this._editing.set(null);
    }
    await this.load();
  }

  private clearActionErrors(): void {
    this._saveError.set(null);
    this._deleteError.set(null);
  }
}

/** {@link toApiError}, with the book-specific wording for a 404. */
function toBookError(error: unknown): ApiError {
  const apiError = toApiError(error);
  return apiError.status === 404 ? { ...apiError, message: BOOK_GONE_MESSAGE } : apiError;
}
