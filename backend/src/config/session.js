import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { Pool } from "pg";
import { env } from "./env.js";


const PgStore = connectPgSimple(session);

const pool = new Pool({
  connectionString: env.databaseUrl,
});

const sessionStore = new PgStore({
  pool,
  tableName: "user_sessions",
  createTableIfMissing: false,
  ttl: 30 * 60,
});

const sessionMiddleware = session({
  name: "isnap.sid",
  store: sessionStore,
  secret: env.sessionSecret,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    secure: env.nodeEnv === "production",
    sameSite: "lax",
    maxAge: 30 * 60 * 1000,
  },
});

export default sessionMiddleware;