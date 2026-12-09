import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Book } from '../../model/book';
import { BookList } from './book-list';

const cleanCode: Book = {
  id: 1,
  title: 'Clean Code',
  description: null,
  author: 'Robert C. Martin',
  isbn: '9780132350884',
  price: 1250,
};
const dune: Book = {
  id: 2,
  title: 'Dune',
  description: 'x'.repeat(100),
  author: 'Frank Herbert',
  isbn: '9780441172719',
  price: 12.5,
};

describe('BookList', () => {
  let fixture: ComponentFixture<BookList>;
  let element: HTMLElement;

  async function show(books: readonly Book[], editingId: number | null = null): Promise<void> {
    fixture.componentRef.setInput('books', books);
    fixture.componentRef.setInput('editingId', editingId);
    await fixture.whenStable();
  }

  function rows(): HTMLTableRowElement[] {
    return Array.from(element.querySelectorAll('tbody tr'));
  }

  function cells(row: HTMLTableRowElement): string[] {
    return Array.from(row.querySelectorAll('td')).map((cell) =>
      (cell.textContent ?? '').replace(/\s+/g, ' ').trim(),
    );
  }

  function button(name: string): HTMLButtonElement {
    const found = element.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);
    if (!found) {
      throw new Error(`No button named "${name}"`);
    }
    return found;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BookList] }).compileComponents();
    fixture = TestBed.createComponent(BookList);
    element = fixture.nativeElement as HTMLElement;
  });

  it('shows one row per book with its ISBN and a formatted price', async () => {
    await show([cleanCode, dune]);

    expect(rows()).toHaveLength(2);
    expect(cells(rows()[0])).toEqual([
      'Clean Code',
      'Robert C. Martin',
      '9780132350884',
      '1,250.00',
      'Edit Delete',
    ]);
    expect(cells(rows()[1])[3]).toBe('12.50');
  });

  it('shows a description of up to 100 characters in full under the title', async () => {
    await show([dune]);

    expect(rows()[0].querySelector('.description')?.textContent).toBe('x'.repeat(100));
  });

  it('cuts a longer description to 100 characters and adds an ellipsis', async () => {
    await show([{ ...dune, description: 'y'.repeat(101) }]);

    expect(rows()[0].querySelector('.description')?.textContent).toBe(`${'y'.repeat(100)}…`);
  });

  it('shows nothing under the title when a book has no description', async () => {
    await show([cleanCode]);

    expect(rows()[0].querySelector('.description')).toBeNull();
  });

  it('shows the empty state when there are no books', async () => {
    await show([]);

    expect(element.querySelector('table')).toBeNull();
    expect(element.textContent).toContain('No books yet. Add one with the form above.');
  });

  it('highlights the row of the book being edited', async () => {
    await show([cleanCode, dune], 2);

    expect(rows()[0].classList).not.toContain('editing');
    expect(rows()[1].classList).toContain('editing');
    expect(rows()[1].getAttribute('aria-current')).toBe('true');
    expect(rows()[0].querySelector('.badge')).toBeNull();
    expect(rows()[1].querySelector('.badge')?.textContent?.trim()).toBe('Editing');
    expect(rows()[1].querySelector('.title')?.textContent).toBe('Dune');
  });

  it('labels the values of each row, for the stacked layout on small screens', async () => {
    await show([cleanCode]);

    const labels = Array.from(rows()[0].querySelectorAll('td[data-label]')).map((cell) =>
      cell.getAttribute('data-label'),
    );
    expect(labels).toEqual(['Author', 'ISBN', 'Price']);
  });

  it('focusEdit() moves focus to the Edit button of that book', async () => {
    await show([cleanCode, dune]);

    fixture.componentInstance.focusEdit(2);

    expect(document.activeElement).toBe(button('Edit Dune'));
  });

  it('emits edit and delete with the clicked book', async () => {
    await show([cleanCode, dune]);
    const edited: Book[] = [];
    const deleted: Book[] = [];
    fixture.componentInstance.edit.subscribe((book) => edited.push(book));
    fixture.componentInstance.delete.subscribe((book) => deleted.push(book));

    button('Edit Dune').click();
    button('Delete Clean Code').click();

    expect(edited).toEqual([dune]);
    expect(deleted).toEqual([cleanCode]);
  });
});
