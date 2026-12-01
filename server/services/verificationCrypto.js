const crypto = require("crypto");

class VerificationEncryptionKeyError extends Error {
  constructor(message) {
    super(message);
    this.name = "VerificationEncryptionKeyError";
    this.status = 503;
  }
}

const getEncryptionKey = () => {
  const encodedKey = process.env.VERIFICATION_ENCRYPTION_KEY;
  if (!encodedKey) {
    throw new VerificationEncryptionKeyError(
      "Identity document encryption is not configured."
    );
  }

  if (!/^[A-Za-z0-9+/]{43}=$/.test(encodedKey)) {
    throw new VerificationEncryptionKeyError(
      "Identity document encryption is not configured correctly."
    );
  }

  const key = Buffer.from(encodedKey, "base64");
  if (key.length !== 32) {
    throw new VerificationEncryptionKeyError(
      "Identity document encryption is not configured correctly."
    );
  }
  return key;
};

const encryptBuffer = (data) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encryptedData = Buffer.concat([cipher.update(data), cipher.final()]);

  return {
    encryptedData,
    iv,
    authTag: cipher.getAuthTag(),
  };
};

const decryptBuffer = ({ encryptedData, iv, authTag }) => {
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    iv
  );
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encryptedData), decipher.final()]);
};

module.exports = {
  VerificationEncryptionKeyError,
  encryptBuffer,
  decryptBuffer,
};
