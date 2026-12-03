import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import {env} from './config/env.js';
import routes from './routes/index.js';
import { notFound, errorHandler } from '../src/middlewares/errorHandler.js';
import { sellerLogoDirectory } from './modules/admin/seller/sellerLogo.js';

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
app.use(
  '/uploads/sellers',
  express.static(sellerLogoDirectory, {
    setHeaders: (res) =>
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'),
  }),
);

app.use('/api/v1', routes);

// these two must stay last
app.use(notFound);
app.use(errorHandler);

export default app;