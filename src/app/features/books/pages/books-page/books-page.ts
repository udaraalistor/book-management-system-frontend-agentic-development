import { Component, inject, OnInit, viewChild } from '@angular/core';

import { BooksStore } from '../../data-access/books.store';
import { Book, BookRequest } from '../../model/book';
import { BookForm } from '../../ui/book-form/book-form';
import { BookList } from '../../ui/book-list/book-list';

/**
 * The routed page at /books. It passes BooksStore's signals into the form and the list, and turns
 * their outputs into store actions (architecture.md §4.3).
 */
@Component({
  imports: [BookForm, BookList],
  selector: 'app-books-page',
  styleUrl: './books-page.scss',
  templateUrl: './books-page.html',
})
export class BooksPage implements OnInit {
  protected readonly store = inject(BooksStore);
  private readonly bookForm = viewChild.required(BookForm);

  ngOnInit(): void {
    void this.store.load();
  }

  protected async save(request: BookRequest): Promise<void> {
    if (await this.store.save(request)) {
      // In edit mode the form has already returned to add mode; this also clears it in add mode.
      this.bookForm().reset();
    }
  }

  protected confirmDelete(book: Book): void {
    if (window.confirm(`Delete "${book.title}"?`)) {
      void this.store.delete(book);
    }
  }

  protected retry(): void {
    void this.store.load();
  }
}
