import 'dotenv/config';

const required = ['DATABASE_URL', 'SESSION_SECRET'];
for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing environment variable: ${key}`);
  }
}

const configuredClientUrl =
  process.env.FRONTEND_URL ||
  process.env.CLIENT_URL ||
  process.env.CORS_ORIGIN ||
  'http://localhost:5173';
const parsedClientUrl = new URL(configuredClientUrl);

if (!['http:', 'https:'].includes(parsedClientUrl.protocol)) {
  throw new Error('FRONTEND_URL must use HTTP or HTTPS.');
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  databaseUrl: process.env.DATABASE_URL,
  clientUrl: parsedClientUrl.origin,
  sessionSecret: process.env.SESSION_SECRET,
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME,
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY,
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET,
  // Optional at startup: only the seller payment step needs these.
  razorpayKeyId: process.env.RAZORPAY_KEY_ID,
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET,
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
  // Optional at startup: only saving and reading seller bank account numbers needs it.
  dataEncryptionKey: process.env.DATA_ENCRYPTION_KEY,
  // Optional: only the "Fetch Website Leads" button needs these.
  websiteApiUrl: process.env.WEBSITE_API_URL,
  websiteApiKey: process.env.WEBSITE_API_KEY,
};
