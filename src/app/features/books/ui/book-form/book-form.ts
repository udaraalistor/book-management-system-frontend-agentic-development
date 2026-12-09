import { DecimalPipe } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  untracked,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { isbn, normalizeIsbn } from '../../../../shared/validators/isbn';
import { maxDecimalPlaces } from '../../../../shared/validators/max-decimal-places';
import { notBlank } from '../../../../shared/validators/not-blank';
import { Book, BookRequest } from '../../model/book';
import { BOOK_LIMITS, BOOK_MESSAGES } from '../../model/book-rules';

/** What the form needs from a failed save. The store's `ApiError` has this shape. */
export interface FormServerError {
  readonly message: string;
  /** Field name → message. */
  readonly fieldErrors: Readonly<Record<string, string>>;
}

type BookField = keyof BookRequest;

/** The fields in the order they appear on screen. */
const FIELD_ORDER: readonly BookField[] = ['title', 'author', 'isbn', 'price', 'description'];

/** Each field's messages, in the order of spec §4.3. A field shows its first failing rule. */
const FIELD_MESSAGES: Record<BookField, readonly (readonly [errorKey: string, message: string])[]> =
  {
    title: [
      ['notBlank', BOOK_MESSAGES.titleRequired],
      ['maxlength', BOOK_MESSAGES.titleTooLong],
    ],
    description: [['maxlength', BOOK_MESSAGES.descriptionTooLong]],
    author: [
      ['notBlank', BOOK_MESSAGES.authorRequired],
      ['maxlength', BOOK_MESSAGES.authorTooLong],
    ],
    isbn: [
      ['notBlank', BOOK_MESSAGES.isbnRequired],
      ['isbn', BOOK_MESSAGES.isbnInvalid],
    ],
    price: [
      ['required', BOOK_MESSAGES.priceRequired],
      ['min', BOOK_MESSAGES.priceNegative],
      ['max', BOOK_MESSAGES.priceOutOfRange],
      ['maxDecimalPlaces', BOOK_MESSAGES.priceOutOfRange],
    ],
  };

/**
 * Adds and edits books. It makes no API calls: it emits `save` with a normalised request and
 * shows the `serverError` it's given. Add mode when `book` is `null`, edit mode otherwise.
 */
@Component({
  imports: [DecimalPipe, ReactiveFormsModule],
  selector: 'app-book-form',
  styleUrl: './book-form.scss',
  templateUrl: './book-form.html',
})
export class BookForm {
  /** The book to edit, or `null` to add one. */
  readonly book = input<Book | null>(null);
  /** Disables the submit button while a save is in progress. */
  readonly saving = input(false);
  /** Why the last save failed. */
  readonly serverError = input<FormServerError | null>(null);

  readonly save = output<BookRequest>();
  readonly cancelEdit = output<void>();

  protected readonly descriptionMaxLength = BOOK_LIMITS.descriptionMaxLength;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [notBlank, Validators.maxLength(BOOK_LIMITS.titleMaxLength)]],
    author: ['', [notBlank, Validators.maxLength(BOOK_LIMITS.authorMaxLength)]],
    isbn: ['', [notBlank, isbn]],
    price: [
      null as number | null,
      [
        Validators.required,
        Validators.min(BOOK_LIMITS.priceMin),
        Validators.max(BOOK_LIMITS.priceMax),
        maxDecimalPlaces(BOOK_LIMITS.priceDecimalPlaces),
      ],
    ],
    description: ['', [Validators.maxLength(BOOK_LIMITS.descriptionMaxLength)]],
  });

  /** A server message that belongs to no field, such as "Can't reach the server…". */
  protected readonly formMessage = computed(() => {
    const error = this.serverError();
    if (!error) {
      return null;
    }
    const hasFieldMessage = Object.keys(error.fieldErrors).some((field) => field in FIELD_MESSAGES);
    return hasFieldMessage ? null : error.message;
  });

  constructor() {
    // Refill the form when another book is edited, and clear it on returning to add mode.
    effect(() => {
      const book = this.book();
      untracked(() => this.fill(book));
    });
    // When a save comes back with field errors, take the user to the first of those fields.
    effect(() => {
      const fieldErrors = this.serverError()?.fieldErrors ?? {};
      const field = FIELD_ORDER.find((name) => fieldErrors[name]);
      if (field) {
        this.focusFieldAfterRender(field);
      }
    });
  }

  /** Brings the form into view and puts the cursor in the Title field. */
  focus(): void {
    this.host.nativeElement.scrollIntoView({ block: 'start' });
    this.fieldElement('title')?.focus({ preventScroll: true });
  }

  /** Clears every field and message. */
  reset(): void {
    this.form.reset();
  }

  /** The message under a field: its first failing rule once touched, otherwise the server's. */
  protected messageFor(field: BookField): string | null {
    const control = this.form.controls[field];
    if (control.touched && control.errors) {
      const rule = FIELD_MESSAGES[field].find(([errorKey]) => control.hasError(errorKey));
      if (rule) {
        return rule[1];
      }
    }
    return this.serverError()?.fieldErrors[field] ?? null;
  }

  protected submit(): void {
    const value = this.form.getRawValue();
    if (this.form.invalid || value.price === null) {
      this.form.markAllAsTouched();
      const firstInvalid = FIELD_ORDER.find((name) => this.form.controls[name].invalid);
      if (firstInvalid) {
        this.focusFieldAfterRender(firstInvalid);
      }
      return;
    }
    // The same normalisation as the server (spec §4.1).
    this.save.emit({
      title: value.title.trim(),
      description: value.description.trim() || null,
      author: value.author.trim(),
      isbn: normalizeIsbn(value.isbn),
      price: value.price,
    });
  }

  protected cancel(): void {
    this.cancelEdit.emit();
  }

  /** Esc leaves edit mode; in add mode it does nothing. */
  protected cancelIfEditing(): void {
    if (this.book()) {
      this.cancel();
    }
  }

  /** Focuses a field once its message is on screen, so screen readers announce both. */
  private focusFieldAfterRender(field: BookField): void {
    afterNextRender(() => this.fieldElement(field)?.focus(), { injector: this.injector });
  }

  private fieldElement(field: BookField): HTMLElement | null {
    return this.host.nativeElement.querySelector<HTMLElement>(`#book-${field}`);
  }

  private fill(book: Book | null): void {
    if (!book) {
      this.form.reset();
      return;
    }
    this.form.reset({
      title: book.title,
      author: book.author,
      isbn: book.isbn,
      price: book.price,
      description: book.description ?? '',
    });
  }
}
