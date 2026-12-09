import { DecimalPipe } from '@angular/common';
import { Component, computed, ElementRef, inject, input, output } from '@angular/core';

import { Book } from '../../model/book';

/** How much of a description the list shows under the title (spec §7.5). */
export const DESCRIPTION_PREVIEW_LENGTH = 100;

/** The table of books. It shows what it's given and reports Edit and Delete clicks. */
@Component({
  imports: [DecimalPipe],
  selector: 'app-book-list',
  styleUrl: './book-list.scss',
  templateUrl: './book-list.html',
})
export class BookList {
  readonly books = input.required<readonly Book[]>();
  /** The id of the book in the form, whose row is highlighted. */
  readonly editingId = input<number | null>(null);

  readonly edit = output<Book>();
  readonly delete = output<Book>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly rows = computed(() =>
    this.books().map((book) => ({ book, preview: previewOf(book.description) })),
  );

  /** Moves focus to a book's Edit button, for example when the user stops editing it. */
  focusEdit(id: number): void {
    this.host.nativeElement.querySelector<HTMLElement>(`tr[data-id="${id}"] .edit`)?.focus();
  }

  protected onEdit(book: Book): void {
    this.edit.emit(book);
  }

  protected onDelete(book: Book): void {
    this.delete.emit(book);
  }
}

function previewOf(description: string | null): string | null {
  if (!description) {
    return null;
  }
  return description.length > DESCRIPTION_PREVIEW_LENGTH
    ? `${description.slice(0, DESCRIPTION_PREVIEW_LENGTH)}…`
    : description;
}
