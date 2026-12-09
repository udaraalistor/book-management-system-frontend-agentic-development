import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'books' },
  {
    path: 'books',
    loadChildren: () => import('./features/books/books.routes').then((m) => m.booksRoutes),
  },
  { path: '**', redirectTo: 'books' },
];
