// AES-256-GCM for values that must be readable again (passwords are hashed instead).
import crypto from "node:crypto";
import { env } from "../config/env.js";
import ApiError from "./ApiError.js";

const getKey = () => {
  if (!/^[0-9a-f]{64}$/i.test(env.dataEncryptionKey ?? "")) {
    console.error("DATA_ENCRYPTION_KEY is missing or is not 64 hex characters");
    throw new ApiError(503, "Bank details can't be used right now. Please contact support");
  }
  return Buffer.from(env.dataEncryptionKey, "hex");
};

// Result: iv.tag.data, each in base64
export const encrypt = (text) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64")).join(".");
};

export const decrypt = (value) => {
  const [iv, tag, data] = value.split(".").map((part) => Buffer.from(part, "base64"));
  const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
};
