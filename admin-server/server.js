
import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';
import hpp from 'hpp';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';

import connectDB from './config/db.js';

import adminAuthRoutes from './routes/adminAuthRoutes.js';
import adminDashboardRoutes from './routes/adminDashboardRoutes.js';
import adminBookRoutes from './routes/adminBookRoutes.js';
import adminUserRoutes from './routes/adminUserRoutes.js';
import adminSystemRoutes from './routes/adminSystemRoutes.js';
import adminOrderRoutes from './routes/adminOrderRoutes.js';
import adminUploadRoutes from './routes/adminUploadRoutes.js';

import { handleOAuthCallback } from './controllers/adminUploadController.js';
import Admin from './models/Admin.js';
import querySanitizer from './middleware/querySanitizer.js';
import logger from './utils/logger.js';

const app = express();

app.set('trust proxy', 1);

// ========================================
// 1. CORS CONFIGURATION
// ========================================

const allowedOrigins = [
    'https://www.redkitindia.com',
    'https://redkitindia.com',
    'https://www.redkitindia.com',
    process.env.CLIENT_URL,
    process.env.ADMIN_CLIENT_URL
]
    .filter(Boolean)
    .map(origin => origin.trim().replace(/\/+$/, ''));

const corsOptions = {
    origin: (origin, callback) => {

        // Allow requests without Origin
        if (!origin) {
            return callback(null, true);
        }

        // Exact allowed origins
        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        try {
            const { hostname } = new URL(origin);

            const isAllowed =
                hostname === 'redkitindia.com' ||
                hostname.endsWith('.redkitindia.com') ||
                (
                    process.env.NODE_ENV !== 'production' &&
                    (
                        hostname === 'localhost' ||
                        hostname === '127.0.0.1'
                    )
                );

            if (isAllowed) {
                return callback(null, true);
            }

        } catch (error) {
            return callback(new Error('Invalid CORS origin'));
        }

        return callback(
            new Error(`CORS blocked: ${origin}`)
        );
    },

    credentials: true,

    methods: [
        'GET',
        'POST',
        'PUT',
        'PATCH',
        'DELETE',
        'OPTIONS'
    ],

    allowedHeaders: [
        'Content-Type',
        'Authorization',
        'x-refresh-token'
    ],

    optionsSuccessStatus: 204,
    maxAge: 86400
};

// CORS must be before routes and rate limiters
app.use(cors(corsOptions));

// ========================================
// 2. SECURITY HEADERS
// ========================================

app.use(
    helmet({
        crossOriginResourcePolicy: {
            policy: 'cross-origin'
        },

        crossOriginOpenerPolicy: {
            policy: 'same-origin-allow-popups'
        },

        xContentTypeOptions: true,

        xFrameOptions: {
            action: 'sameorigin'
        },

        referrerPolicy: {
            policy: 'strict-origin-when-cross-origin'
        },

        hidePoweredBy: true
    })
);

// ========================================
// 3. BODY PARSING
// ========================================

app.use(express.json({
    limit: '50mb'
}));

app.use(express.urlencoded({
    extended: true,
    limit: '50mb'
}));

app.use(cookieParser());

// ========================================
// 4. DATA SECURITY
// ========================================

app.use(
    mongoSanitize({
        replaceWith: '_'
    })
);

app.use(hpp());

app.use(querySanitizer);

// ========================================
// 5. RATE LIMITING
// ========================================

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,

    message: {
        success: false,
        message: 'Too many requests. Try again later.'
    },

    standardHeaders: true,
    legacyHeaders: false,

    skip: (req) => req.method === 'OPTIONS'
});

// Login limiter
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,

    message: {
        success: false,
        message: 'Too many login attempts.'
    },

    standardHeaders: true,
    legacyHeaders: false,

    skip: (req) => req.method === 'OPTIONS'
});

// Refresh token limiter
const refreshLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,

    message: {
        success: false,
        message: 'Too many refresh attempts.'
    },

    standardHeaders: true,
    legacyHeaders: false,

    skip: (req) => req.method === 'OPTIONS'
});

// Apply rate limiters
app.use('/api', apiLimiter);

app.use(
    '/api/admin/auth/login',
    authLimiter
);

app.use(
    '/api/admin/auth/register-admin',
    authLimiter
);

app.use(
    '/api/admin/auth/refresh',
    refreshLimiter
);

// ========================================
// 6. ADMIN ROUTES
// ========================================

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

// ========================================
// 7. OAUTH CALLBACK
// ========================================

app.get(
    '/api/v1/callback',
    handleOAuthCallback
);

// ========================================
// 8. HEALTH CHECK
// ========================================

app.get('/', (req, res) => {
    res.json({
        status: 'OK',
        server: 'BookMart Admin Dedicated Server',
        api: '/api/admin',
        health: '/api/health',
        adminHealth: '/api/admin/health',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        server: 'BookMart Admin Server',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

app.get('/api/admin/health', (req, res) => {
    res.json({
        status: 'OK',
        service: 'BookMart Admin Service',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

// ========================================
// 9. 404 HANDLER
// ========================================

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Admin API Route not found: ${req.method} ${req.originalUrl}`
    });
});

// ========================================
// 10. GLOBAL ERROR HANDLER
// ========================================

app.use((err, req, res, next) => {

    const status =
        err.status ||
        (res.statusCode !== 200 ? res.statusCode : 500);

    logger.error(
        `[ADMIN ERROR ${status}] [${req.method}] ${req.originalUrl}\n` +
        `Message: ${err.message}\n` +
        `Stack: ${err.stack || 'No stack trace'}`
    );

    res.status(status).json({
        success: false,
        message: err.message || 'Internal Admin Server error'
    });
});

// ========================================
// 11. SERVER START
// ========================================

const isTesting =
    process.env.NODE_ENV === 'test' ||
    process.argv.some(arg => arg.includes('test'));

let server;

if (!isTesting) {

    const PORT = process.env.PORT || 5001;

    server = app.listen(PORT, '0.0.0.0', () => {

        logger.info(
            `BookMart ADMIN Server running on port ${PORT}`
        );

    });

    // Connect database and create default admin
    connectDB()
        .then(async () => {

            try {

                const adminCount = await Admin.countDocuments();

                if (adminCount === 0) {

                    const email = process.env.ADMIN_DEFAULT_EMAIL;
                    const password = process.env.ADMIN_DEFAULT_PASSWORD;

                    if (!email || !password) {

                        logger.warn(
                            'No admin account exists and default credentials are missing.'
                        );

                    } else {

                        await Admin.create({
                            name: 'System Administrator',
                            email,
                            password,
                            role: 'admin',
                            isActive: true
                        });

                        logger.info(
                            `Default administrator created: ${email}`
                        );
                    }
                }

            } catch (error) {

                logger.error(
                    `Admin auto-sync error: ${error.message}`
                );
            }

        })
        .catch(error => {

            logger.error(
                `Database connection failed: ${error.message}`
            );

            process.exit(1);
        });
}

// ========================================
// 12. GRACEFUL SHUTDOWN
// ========================================

const gracefulShutdown = (signal) => {

    logger.info(`Received ${signal}. Shutting down...`);

    if (server) {

        server.close(async () => {

            try {

                await mongoose.connection.close(false);

                logger.info('MongoDB connection closed.');

                process.exit(0);

            } catch (error) {

                logger.error(
                    `MongoDB shutdown error: ${error.message}`
                );

                process.exit(1);
            }

        });

    } else {
        process.exit(0);
    }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// ========================================
// 13. PROCESS ERROR HANDLING
// ========================================

process.on('unhandledRejection', (reason) => {

    logger.error(
        `Unhandled Rejection: ${reason?.message || reason}`
    );

});

process.on('uncaughtException', (error) => {

    logger.error(
        `Uncaught Exception: ${error.message}`
    );

    process.exit(1);
});

export default app;
