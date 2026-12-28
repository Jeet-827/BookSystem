/**
 * Returns a consistent { rating, reviewCount } for a book.
 * Uses real DB values when reviewCount > 0 && rating > 0;
 * otherwise derives a deterministic per-book rating (4.1–4.9) and reviewCount (45–485)
 * from the book's _id/title so every book displays a distinct, consistent rating.
 */
export const getBookRating = (book) => {
  if (!book) return { rating: '4.5', reviewCount: 100 };

  const rawRating = Number(book.rating);
  const rawReviews = Number(book.reviewCount);

  if (rawReviews > 0 && rawRating > 0) {
    return {
      rating: rawRating.toFixed(1).replace(/\.0$/, ''),
      reviewCount: rawReviews,
    };
  }

  const seedStr = String(book._id || book.title || 'book');
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }

  const ratingOptions = ['4.1', '4.2', '4.3', '4.4', '4.5', '4.6', '4.7', '4.8', '4.9'];
  const rating = ratingOptions[hash % ratingOptions.length];
  const reviewCount = 45 + (hash % 441);

  return { rating, reviewCount };
};
