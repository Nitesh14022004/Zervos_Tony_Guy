import rateLimit from 'express-rate-limit';
import { logRateLimitExceeded } from '../middleware/rate-limit';

// COMMENTED OUT FOR TESTING - NO RATE LIMITING ACTIVE
// export const authLimiter = rateLimit({
//   windowMs: 15 * 60 * 1000,
//   max: 20,
//   message: 'Too many auth attempts. Please try again later.',
//   standardHeaders: true,
//   legacyHeaders: false,
//   handler: logRateLimitExceeded,
// });

// export const apiLimiter = rateLimit({
//   windowMs: 15 * 60 * 1000,
//   max: 100,
//   message: 'Too many requests from this IP, please try again later.',
//   standardHeaders: true,
//   legacyHeaders: false,
//   handler: logRateLimitExceeded,
// });

// Dummy pass-through middleware for testing (no rate limiting)
export const authLimiter = (req: any, res: any, next: any) => next();
export const apiLimiter = (req: any, res: any, next: any) => next();


