import { Routes } from '@angular/router';

import { BooksStore } from './data-access/books.store';
import { BooksPage } from './pages/books-page/books-page';

/** The books feature, lazy-loaded at /books. BooksStore is provided here, not in root. */
export const booksRoutes: Routes = [{ path: '', component: BooksPage, providers: [BooksStore] }];
