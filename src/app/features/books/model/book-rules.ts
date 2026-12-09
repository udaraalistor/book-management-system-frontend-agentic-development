/** The limits in spec §4.1, shared by the form's validators. */
export const BOOK_LIMITS = {
  titleMaxLength: 255,
  descriptionMaxLength: 1000,
  authorMaxLength: 255,
  priceMin: 0,
  priceMax: 99_999_999.99,
  priceDecimalPlaces: 2,
} as const;

/** The validation messages in spec §4.3, word for word the same as the API's. */
export const BOOK_MESSAGES = {
  titleRequired: 'Title is required.',
  titleTooLong: 'Title must be 255 characters or fewer.',
  descriptionTooLong: 'Description must be 1,000 characters or fewer.',
  authorRequired: 'Author is required.',
  authorTooLong: 'Author must be 255 characters or fewer.',
  isbnRequired: 'ISBN is required.',
  isbnInvalid: 'ISBN must be a valid ISBN-10 or ISBN-13.',
  isbnTaken: 'A book with this ISBN already exists.',
  priceRequired: 'Price is required.',
  priceNegative: 'Price cannot be negative.',
  priceOutOfRange: 'Price must be at most 99,999,999.99 with up to 2 decimal places.',
} as const;
