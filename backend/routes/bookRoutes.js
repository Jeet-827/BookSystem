import express from 'express';
import {
  getAllBooks,
  getBookById,
  getFeaturedBooks,
  getBestsellers,
  searchBooksPreview,
} from '../controllers/bookController.js';
import cache from '../utils/cache.js';

const router = express.Router();

router.get('/preview', cache.middleware(30000), searchBooksPreview);
router.get('/', cache.middleware(30000), getAllBooks);
router.get('/featured', cache.middleware(60000), getFeaturedBooks);
router.get('/bestsellers', cache.middleware(60000), getBestsellers);
router.get('/:id', cache.middleware(30000), getBookById);

export default router;
