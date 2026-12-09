/** A book as the API returns it (spec §4.2). */
export interface Book {
  readonly id: number;
  readonly title: string;
  readonly description: string | null;
  readonly author: string;
  readonly isbn: string;
  readonly price: number;
}

/** The body of a create or update request: every field except `id`. */
export type BookRequest = Omit<Book, 'id'>;
