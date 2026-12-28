
import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';
import hpp from 'hpp';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';

import connectDB from './config/db.js';
import Admin from './models/Admin.js';
import logger from './utils/logger.js';

import adminAuthRoutes from './routes/adminAuthRoutes.js';
import adminDashboardRoutes from './routes/adminDashboardRoutes.js';
import adminBookRoutes from './routes/adminBookRoutes.js';
import adminUserRoutes from './routes/adminUserRoutes.js';
import adminSystemRoutes from './routes/adminSystemRoutes.js';
import adminOrderRoutes from './routes/adminOrderRoutes.js';
import adminUploadRoutes from './routes/adminUploadRoutes.js';

import { handleOAuthCallback } from './controllers/adminUploadController.js';

const app = express();

app.set('trust proxy', 1);



app.use(cors({
    origin: [
        'https://redkitindia.com',
        'https://www.redkitindia.com',
        process.env.CLIENT_URL,
        process.env.ADMIN_CLIENT_URL,
        'http://localhost:5173'
    ].filter(Boolean),
    credentials: true
}));
// Security
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(cookieParser());

app.use(mongoSanitize({ replaceWith: '_' }));
app.use(hpp());

// Rate limiting
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    skip: req => req.method === 'OPTIONS',
    message: {
        success: false,
        message: 'Too many requests. Try again later.'
    }
});

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skip: req => req.method === 'OPTIONS',
    message: {
        success: false,
        message: 'Too many login attempts.'
    }
});

const refreshLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    skip: req => req.method === 'OPTIONS'
});

app.use('/api', apiLimiter);
app.use('/api/admin/auth/login', authLimiter);
app.use('/api/admin/auth/register-admin', authLimiter);
app.use('/api/admin/auth/refresh', refreshLimiter);

// Admin routes
app.use('/api/admin/auth', adminAuthRoutes);
app.use('/api/admin/dashboard', adminDashboardRoutes);
app.use('/api/admin/books', adminBookRoutes);
app.use('/api/admin/users', adminUserRoutes);
app.use('/api/admin/system', adminSystemRoutes);
app.use('/api/admin/orders', adminOrderRoutes);

app.use('/api/admin/upload', adminUploadRoutes);
app.use('/api/admin/drive', adminUploadRoutes);
app.use('/api/upload', adminUploadRoutes);
app.use('/api/drive', adminUploadRoutes);

// OAuth callback
app.get('/api/v1/callback', handleOAuthCallback);

// Health checks
app.get('/', (req, res) => {
    res.json({
        status: 'OK',
        server: 'BookMart Admin Server'
    });
});

app.get('/api/health', (req, res) => {
    res.json({ status: 'OK' });
});

app.get('/api/admin/health', (req, res) => {
    res.json({ status: 'OK' });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`
    });
});

// Global error handler
app.use((err, req, res, next) => {
    logger.error(err.stack || err.message);

    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal Server Error'
    });
});

// Start server
let server;

const startServer = async () => {
    try {
        await connectDB();

        // Create default admin if no admin exists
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

                logger.info('Default admin created.');
            } else {
                logger.warn('Default admin credentials are missing.');
            }
        }

        const PORT = process.env.PORT || 5001;

        server = app.listen(PORT, '0.0.0.0', () => {
            logger.info(`Admin server running on port ${PORT}`);
        });

    } catch (error) {
        logger.error(`Server startup failed: ${error.message}`);
        process.exit(1);
    }
};

if (
    process.env.NODE_ENV !== 'test' &&
    !process.argv.some(arg => arg.includes('test'))
) {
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
    logger.error(`Unhandled rejection: ${error}`);
});

process.on('uncaughtException', error => {
    logger.error(`Uncaught exception: ${error.message}`);
    process.exit(1);
});

export default app;
