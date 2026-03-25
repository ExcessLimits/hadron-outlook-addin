import * as crypto from "crypto";
import * as fs from "fs";
import * as path from "path";

interface StoredToken {
  accessToken: string;
  createdAt: number;
}

interface TokenFileData {
  [userId: string]: string; // encrypted token
}

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

// File-based store for development — survives func restarts.
// Production: replace with Azure Table Storage.
const TOKEN_FILE = path.join(__dirname, "..", "..", ".tokens.json");

function getEncryptionKey(): Buffer {
  const secret = process.env.TOKEN_STORE_SECRET || "dev-secret-change-in-production";
  return crypto.createHash("sha256").update(secret).digest();
}

function encrypt(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString("base64");
}

function decrypt(ciphertext: string): string {
  const key = getEncryptionKey();
  const data = Buffer.from(ciphertext, "base64");
  const iv = data.subarray(0, IV_LENGTH);
  const authTag = data.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const encrypted = data.subarray(IV_LENGTH + AUTH_TAG_LENGTH);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  return decipher.update(encrypted) + decipher.final("utf8");
}

function readTokenFile(): TokenFileData {
  try {
    if (fs.existsSync(TOKEN_FILE)) {
      return JSON.parse(fs.readFileSync(TOKEN_FILE, "utf8"));
    }
  } catch {
    // Corrupted file — start fresh
  }
  return {};
}

function writeTokenFile(data: TokenFileData): void {
  fs.writeFileSync(TOKEN_FILE, JSON.stringify(data, null, 2));
}

export async function getToken(userId: string): Promise<string | null> {
  const tokens = readTokenFile();
  const stored = tokens[userId];
  if (!stored) return null;
  try {
    const parsed: StoredToken = JSON.parse(decrypt(stored));
    return parsed.accessToken;
  } catch {
    delete tokens[userId];
    writeTokenFile(tokens);
    return null;
  }
}

export async function setToken(userId: string, accessToken: string): Promise<void> {
  const tokens = readTokenFile();
  const data: StoredToken = { accessToken, createdAt: Date.now() };
  tokens[userId] = encrypt(JSON.stringify(data));
  writeTokenFile(tokens);
}

export async function deleteToken(userId: string): Promise<void> {
  const tokens = readTokenFile();
  delete tokens[userId];
  writeTokenFile(tokens);
}
