const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';

function getEncryptionKey() {
  const rawKey =
    process.env.EMAIL_SECRET_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'loomlead_fallback_dev_encryption_key_change_in_prod';
  return crypto.createHash('sha256').update(String(rawKey)).digest();
}

/**
 * Encrypts a plain-text provider/SMTP secret using AES-256-GCM.
 * Returns null if secret is empty.
 */
function encryptSecret(plainText) {
  const trimmed = String(plainText || '').trim();
  if (!trimmed) return null;

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(trimmed, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/**
 * Decrypts AES-256-GCM ciphertext strictly server-side.
 */
function decryptSecret(payload) {
  if (!payload || typeof payload !== 'string') return null;
  const parts = payload.split(':');
  if (parts.length !== 3) return null;

  try {
    const [ivHex, authTagHex, cipherHex] = parts;
    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      getEncryptionKey(),
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
    let decrypted = decipher.update(cipherHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (err) {
    return null;
  }
}

/**
 * Builds a UI-safe masked indicator (e.g. "••••abcd") without exposing raw key.
 */
function maskSecretHint(rawSecret) {
  const str = String(rawSecret || '').trim();
  if (!str) return '••••';
  if (str.length <= 4) return '••••';
  return `••••${str.slice(-4)}`;
}

/**
 * Validates and resolves a sender's secret from either encrypted storage or server env var.
 */
function resolveSenderSecret(senderRow) {
  if (!senderRow) return null;
  if (senderRow.secret_source === 'env_ref') {
    const envName = String(senderRow.secret_env_key || '').trim();
    if (!/^[A-Z0-9_]{3,80}$/.test(envName)) return null;
    return process.env[envName] || null;
  }
  return decryptSecret(senderRow.encrypted_secret);
}

module.exports = {
  encryptSecret,
  decryptSecret,
  maskSecretHint,
  resolveSenderSecret
};
