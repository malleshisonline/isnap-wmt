import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import {env} from './config/env.js';
import sessionMiddleware from './config/session.js';
import routes from './routes/index.js';
import { razorpayWebhook } from './modules/seller/onboarding/payment.webhook.js';
import { notFound, errorHandler } from './middlewares/errorHandler.js';

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
// Must stay before express.json(): the signature is checked against the exact bytes received
app.post('/api/v1/webhooks/razorpay', express.raw({ type: () => true, limit: '1mb' }), razorpayWebhook);
app.use(express.json({ limit: '1mb' }));
app.use(sessionMiddleware);

app.use('/api/v1', routes);

// these two must stay last
app.use(notFound);
app.use(errorHandler);

export default app;