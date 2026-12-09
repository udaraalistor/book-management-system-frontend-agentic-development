import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';

import { BooksStore } from '../../data-access/books.store';
import { Book, BookRequest } from '../../model/book';
import { BookForm } from '../../ui/book-form/book-form';
import { BookList } from '../../ui/book-list/book-list';

/** A short confirmation shown in the corner after a successful action. */
interface Toast {
  readonly id: number;
  readonly message: string;
}

/** How long a toast stays on screen. */
export const TOAST_DURATION_MS = 4000;

/**
 * The routed page at /books. It passes BooksStore's signals into the form and the list, turns
 * their outputs into store actions, and owns what the store must not touch: the delete
 * confirmation dialog, toasts and focus (architecture.md §4.3).
 */
@Component({
  imports: [BookForm, BookList],
  selector: 'app-books-page',
  styleUrl: './books-page.scss',
  templateUrl: './books-page.html',
})
export class BooksPage implements OnInit {
  protected readonly store = inject(BooksStore);

  /** The book whose deletion the dialog is asking about. */
  protected readonly pendingDelete = signal<Book | null>(null);
  protected readonly toasts = signal<readonly Toast[]>([]);

  private readonly bookForm = viewChild.required(BookForm);
  private readonly bookList = viewChild(BookList);
  private readonly deleteDialog = viewChild.required<ElementRef<HTMLDialogElement>>('deleteDialog');
  private readonly booksHeading = viewChild.required<ElementRef<HTMLElement>>('booksHeading');
  private readonly injector = inject(Injector);
  private readonly toastTimers = new Set<ReturnType<typeof setTimeout>>();
  private nextToastId = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.toastTimers.forEach((timer) => clearTimeout(timer)));
  }

  ngOnInit(): void {
    void this.store.load();
  }

  protected startEdit(book: Book): void {
    this.store.startEdit(book);
    // Once the form has refilled, so a screen reader reads the book's title in the field.
    afterNextRender(() => this.bookForm().focus(), { injector: this.injector });
  }

  protected cancelEdit(): void {
    const book = this.store.editing();
    this.store.cancelEdit();
    if (book) {
      this.bookList()?.focusEdit(book.id);
    }
  }

  protected async save(request: BookRequest): Promise<void> {
    const edited = this.store.editing();
    if (!(await this.store.save(request))) {
      return;
    }
    // In edit mode the form has already returned to add mode; this also clears it in add mode.
    this.bookForm().reset();
    if (edited) {
      this.notify(`"${request.title}" was updated.`);
      // Back to the row the user came from, which now shows the new values.
      this.bookList()?.focusEdit(edited.id);
    } else {
      this.notify(`"${request.title}" was added.`);
    }
  }

  protected confirmDelete(book: Book): void {
    this.pendingDelete.set(book);
    // Opened once the dialog shows this book, so its Cancel button can take focus.
    afterNextRender(
      () => {
        const dialog = this.deleteDialog().nativeElement;
        if (!dialog.open) {
          dialog.showModal();
        }
      },
      { injector: this.injector },
    );
  }

  protected async deleteConfirmed(book: Book): Promise<void> {
    this.deleteDialog().nativeElement.close();
    if (await this.store.delete(book)) {
      this.notify(`"${book.title}" was deleted.`);
    }
    if (!this.store.books().some(({ id }) => id === book.id)) {
      // The row, and the Delete button that had focus, are gone.
      this.booksHeading().nativeElement.focus();
    }
  }

  protected deleteDialogClosed(): void {
    this.pendingDelete.set(null);
  }

  protected retry(): void {
    void this.store.load();
  }

  private notify(message: string): void {
    const id = ++this.nextToastId;
    this.toasts.update((toasts) => [...toasts, { id, message }]);
    const timer = setTimeout(() => {
      this.toastTimers.delete(timer);
      this.toasts.update((toasts) => toasts.filter((toast) => toast.id !== id));
    }, TOAST_DURATION_MS);
    this.toastTimers.add(timer);
  }
}
