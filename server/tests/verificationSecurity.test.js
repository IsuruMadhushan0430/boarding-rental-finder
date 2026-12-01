const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { test } = require("node:test");
const {
  encryptBuffer,
  decryptBuffer,
  VerificationEncryptionKeyError,
} = require("../services/verificationCrypto");
const { sanitizeMetadata } = require("../services/auditLogService");
const { validateDocumentFile } = require("../controllers/landlordVerificationController");

const withEncryptionKey = async (run) => {
  const previousKey = process.env.VERIFICATION_ENCRYPTION_KEY;
  process.env.VERIFICATION_ENCRYPTION_KEY = crypto
    .randomBytes(32)
    .toString("base64");
  try {
    await run();
  } finally {
    if (previousKey === undefined) {
      delete process.env.VERIFICATION_ENCRYPTION_KEY;
    } else {
      process.env.VERIFICATION_ENCRYPTION_KEY = previousKey;
    }
  }
};

test("verification encryption round-trips identity content", async () => {
  await withEncryptionKey(() => {
    const identity = Buffer.from("123456789V");
    const encrypted = encryptBuffer(identity);
    assert.notDeepEqual(encrypted.encryptedData, identity);
    assert.deepEqual(decryptBuffer(encrypted), identity);
  });
});

test("verification encryption rejects tampered authentication tags", async () => {
  await withEncryptionKey(() => {
    const encrypted = encryptBuffer(Buffer.from("private data"));
    encrypted.authTag[0] ^= 0xff;
    assert.throws(() => decryptBuffer(encrypted), /authenticate|Unsupported state/i);
  });
});

test("verification encryption fails explicitly when its key is missing", () => {
  const previousKey = process.env.VERIFICATION_ENCRYPTION_KEY;
  delete process.env.VERIFICATION_ENCRYPTION_KEY;
  try {
    assert.throws(
      () => encryptBuffer(Buffer.from("private data")),
      VerificationEncryptionKeyError
    );
  } finally {
    if (previousKey !== undefined) {
      process.env.VERIFICATION_ENCRYPTION_KEY = previousKey;
    }
  }
});

test("verification uploads require matching image or PDF signatures", () => {
  assert.equal(
    validateDocumentFile({
      originalname: "front.jpg",
      mimetype: "image/jpeg",
      buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
    }).contentType,
    "image/jpeg"
  );
  assert.throws(
    () =>
      validateDocumentFile({
        originalname: "fake.pdf",
        mimetype: "application/pdf",
        buffer: Buffer.from("not a PDF"),
      }),
    /does not match/
  );
});

test("audit metadata drops identity data and unknown fields", () => {
  assert.deepEqual(
    sanitizeMetadata({
      status: "verified",
      changedFields: ["price", "identificationNumber", "password"],
      email: "private@example.test",
      documentBytes: "secret",
    }),
    { status: "verified", changedFields: ["price"] }
  );
});
