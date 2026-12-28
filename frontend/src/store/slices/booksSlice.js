import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../api/axios';

export const buildBookQueryParams = (filters = {}, page = 1) => {
  const queryParams = {
    sort: filters.sort || 'featured',
    page: Math.max(1, Number(page) || 1),
  };

  if (filters.search && filters.search.trim()) {
    queryParams.search = filters.search.trim();
  }
  if (filters.category && filters.category !== 'All') {
    queryParams.category = filters.category;
  }
  if (filters.minPrice !== '' && filters.minPrice !== undefined && !isNaN(filters.minPrice)) {
    queryParams.minPrice = filters.minPrice;
  }
  if (filters.maxPrice !== '' && filters.maxPrice !== undefined && !isNaN(filters.maxPrice)) {
    queryParams.maxPrice = filters.maxPrice;
  }

  return queryParams;
};

// Async Thunk: Fetch all books with query params (supports AbortSignal)
export const fetchBooks = createAsyncThunk(
  'books/fetchBooks',
  async (params = {}, { rejectWithValue, signal }) => {
    try {
      const response = await api.get('/books', { params, signal });
      return response.data;
    } catch (err) {
      if (err.code === 'ERR_CANCELED') {
        return rejectWithValue('Request canceled');
      }
      return rejectWithValue(err.response?.data?.message || err.message || 'Failed to fetch books');
    }
  }
);

export const fetchBookById = createAsyncThunk(
  'books/fetchBookById',
  async (id, { rejectWithValue, signal }) => {
    try {
      const response = await api.get(`/books/${id}`, { signal });
      return response.data.book;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Failed to fetch book detail');
    }
  }
);

export const fetchFeaturedBooks = createAsyncThunk(
  'books/fetchFeaturedBooks',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/books/featured');
      return response.data.books || [];
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Failed to fetch featured books');
    }
  },
  {
    condition: (arg, { getState }) => {
      if (arg?.force) return true;
      const { books } = getState();
      if (books.featuredLoading) return false;
      if (books.featuredBooks && books.featuredBooks.length > 0) return false;
      return true;
    },
  }
);

// Async Thunk: Fetch bestsellers
export const fetchBestsellers = createAsyncThunk(
  'books/fetchBestsellers',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/books/bestsellers');
      return response.data.books || [];
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || 'Failed to fetch bestsellers');
    }
  },
  {
    condition: (arg, { getState }) => {
      if (arg?.force) return true;
      const { books } = getState();
      if (books.bestsellersLoading) return false;
      if (books.bestsellers && books.bestsellers.length > 0) return false;
      return true;
    },
  }
);

const initialState = {
  books: [],
  featuredBooks: [],
  bestsellers: [],
  currentBook: null,
  currentPage: 1,
  totalPages: 1,
  totalBooks: 0,
  loading: false,
  featuredLoading: false,
  bestsellersLoading: false,
  detailLoading: false,
  error: null,
  featuredError: null,
  bestsellersError: null,
  activeRequestId: null,
  filters: {
    search: '',
    category: 'All',
    minPrice: '',
    maxPrice: '',
    sort: 'featured',
  },
};

const booksSlice = createSlice({
  name: 'books',
  initialState,
  reducers: {
    setFilter: (state, action) => {
      state.filters = { ...state.filters, ...action.payload };
      state.currentPage = 1;
    },
    setPage: (state, action) => {
      state.currentPage = Math.max(1, Number(action.payload) || 1);
    },
    resetFilters: (state) => {
      state.filters = {
        search: '',
        category: 'All',
        minPrice: '',
        maxPrice: '',
        sort: 'featured',
      };
      state.currentPage = 1;
    },
    clearCurrentBook: (state) => {
      state.currentBook = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch Books
      .addCase(fetchBooks.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.activeRequestId = action.meta?.requestId || null;
      })
      .addCase(fetchBooks.fulfilled, (state, action) => {
        if (state.activeRequestId && action.meta?.requestId && state.activeRequestId !== action.meta.requestId) return;
        state.loading = false;
        state.error = null;
        state.books = action.payload.books || [];
        state.currentPage = action.payload.currentPage || 1;
        state.totalPages = action.payload.totalPages || 1;
        state.totalBooks = action.payload.totalBooks ?? (action.payload.books?.length || 0);
      })
      .addCase(fetchBooks.rejected, (state, action) => {
        if (state.activeRequestId && action.meta?.requestId && state.activeRequestId !== action.meta.requestId) return;
        state.loading = false;
        if (action.payload !== 'Request canceled') {
          state.error = action.payload || 'Failed to fetch books';
        }
      })

      // Fetch Book By ID
      .addCase(fetchBookById.pending, (state) => {
        state.detailLoading = true;
        state.error = null;
        state.currentBook = null;
      })
      .addCase(fetchBookById.fulfilled, (state, action) => {
        state.detailLoading = false;
        state.currentBook = action.payload;
      })
      .addCase(fetchBookById.rejected, (state, action) => {
        state.detailLoading = false;
        state.error = action.payload || 'Failed to fetch book detail';
      })

      // Featured Books
      .addCase(fetchFeaturedBooks.pending, (state) => {
        state.featuredLoading = true;
        state.featuredError = null;
      })
      .addCase(fetchFeaturedBooks.fulfilled, (state, action) => {
        state.featuredLoading = false;
        state.featuredError = null;
        state.featuredBooks = action.payload;
      })
      .addCase(fetchFeaturedBooks.rejected, (state, action) => {
        state.featuredLoading = false;
        state.featuredError = action.payload || 'Failed to load featured books';
      })

      // Bestsellers
      .addCase(fetchBestsellers.pending, (state) => {
        state.bestsellersLoading = true;
        state.bestsellersError = null;
      })
      .addCase(fetchBestsellers.fulfilled, (state, action) => {
        state.bestsellersLoading = false;
        state.bestsellersError = null;
        state.bestsellers = action.payload;
      })
      .addCase(fetchBestsellers.rejected, (state, action) => {
        state.bestsellersLoading = false;
        state.bestsellersError = action.payload || 'Failed to load trending bestsellers';
      });
  },
});

export const { setFilter, setPage, resetFilters, clearCurrentBook } = booksSlice.actions;
export default booksSlice.reducer;
