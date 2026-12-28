
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';
import hpp from 'hpp';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import compression from 'compression';

import connectDB, { getDbStatus } from './config/db.js';
import cache from './utils/cache.js';

import authRoutes from './routes/authRoutes.js';
import bookRoutes from './routes/bookRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import posterRoutes from './routes/posterRoutes.js';

import Book from './models/Book.js';
import Admin from './models/Admin.js';
import Poster from './models/Poster.js';

import { sampleBooks } from './data/sampleBooks.js';
import { samplePosters } from './data/samplePosters.js';

import { errorHandler } from './middleware/errorHandler.js';
import querySanitizer from './middleware/querySanitizer.js';
import logger from './utils/logger.js';

const app = express();

app.set('trust proxy', 1);

// CORS
app.use(cors({
    origin: [
        'https://redkitindia.com',
        'https://www.redkitindia.com',
        'http://localhost:5173',
        'http://localhost:5174',
        'http://localhost:3000',
        process.env.CLIENT_URL,
        process.env.ADMIN_CLIENT_URL
    ].filter(Boolean),
    credentials: true
}));

// Security
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }
}));

app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

app.use(mongoSanitize({ replaceWith: '_' }));
app.use(hpp());
app.use(querySanitizer);

// Rate limiting
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200
});

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30
});

const refreshLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60
});

const checkoutLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 5
});

app.use('/api', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/refresh', refreshLimiter);
app.use('/api/orders', checkoutLimiter);

// Customer routes
app.use('/api/auth', authRoutes);
app.use('/api/books', cache.middleware(60000), bookRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/posters', cache.middleware(60000), posterRoutes);

// Block admin routes
app.use(['/api/admin', '/api/upload', '/api/drive'], (req, res) => {
    res.status(403).json({
        success: false,
        message: 'Use the dedicated Admin Server.',
        adminServerPort: 5001
    });
});

// Health checks
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'BookMart API is running'
    });
});

app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        status: 'OK',
        uptime: process.uptime()
    });
});

app.get('/api/ready', (req, res) => {
    const dbStatus = getDbStatus();

    if (dbStatus.state !== 'connected') {
        return res.status(503).json({
            success: false,
            status: 'NOT_READY',
            reason: `Database is ${dbStatus.state}`
        });
    }

    res.json({
        success: true,
        status: 'READY',
        db: dbStatus.state
    });
});

// 404
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found'
    });
});

// Error handler
app.use(errorHandler);

// Start server
const isTesting = process.env.NODE_ENV === 'test';

let server;

const startServer = async () => {
    try {
        await connectDB();

        // Seed books
        if (await Book.countDocuments() === 0) {
            await Book.insertMany(sampleBooks);
        }

        // Seed posters
        if (await Poster.countDocuments() === 0) {
            await Poster.insertMany(samplePosters);
        }

        // Create default admin
        if (await Admin.countDocuments() === 0) {
            const email = process.env.ADMIN_DEFAULT_EMAIL;
            const password = process.env.ADMIN_DEFAULT_PASSWORD;

            if (email && password) {
                await Admin.create({
                    name: 'System Administrator',
                    email,
                    password,
                    role: 'admin',
                    isActive: true
                });
            }
        }

        const PORT = process.env.PORT || 5000;

        server = app.listen(PORT, '0.0.0.0', () => {
            logger.info(`Server running on port ${PORT}`);
        });

    } catch (error) {
        logger.error(`Server startup failed: ${error.message}`);
        process.exit(1);
    }
};

if (!isTesting) {
    startServer();
}

// Graceful shutdown
const shutdown = async () => {
    if (server) {
        server.close();
    }

    await mongoose.connection.close();
    process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

process.on('unhandledRejection', error => {
    logger.error(error);
});

process.on('uncaughtException', error => {
    logger.error(error);
    process.exit(1);
});

export default app;
