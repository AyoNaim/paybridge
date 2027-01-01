
import {
    createCipheriv,
    createDecipheriv,
    randomBytes,
} from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const KEY_LENGTH = 32;

function getEncryptionKey(): Buffer {
    const encodedKey = process.env.PAYBRIDGE_ENCRYPTION_KEY;

    if (!encodedKey) {
        throw new Error("PAYBRIDGE_ENCRYPTION_KEY is not configured");
    }

    const key = Buffer.from(encodedKey, "base64");

    if (key.length !== KEY_LENGTH) {
        throw new Error(
            "PAYBRIDGE_ENCRYPTION_KEY must decode to exactly 32 bytes"
        );
    }

    return key;
}

export function encryptSecret(
    plaintext: string,
    context: string
): string {
    if (!plaintext) {
        throw new Error("Cannot encrypt an empty secret");
    }

    const key = getEncryptionKey();
    const iv = randomBytes(IV_LENGTH);

    const cipher = createCipheriv(ALGORITHM, key, iv);

    // Bind the ciphertext to its intended purpose.
    cipher.setAAD(Buffer.from(context, "utf8"));

    const encrypted = Buffer.concat([
        cipher.update(plaintext, "utf8"),
        cipher.final(),
    ]);

    const authTag = cipher.getAuthTag();

    return [
        "v1",
        iv.toString("base64"),
        authTag.toString("base64"),
        encrypted.toString("base64"),
    ].join(":");
}

export function decryptSecret(
    encryptedValue: string,
    context: string
): string {
    const parts = encryptedValue.split(":");

    if (parts.length !== 4 || parts[0] !== "v1") {
        throw new Error("Unsupported or invalid encrypted secret format");
    }

    const [, encodedIv, encodedTag, encodedData] = parts;

    const iv = Buffer.from(encodedIv, "base64");
    const authTag = Buffer.from(encodedTag, "base64");
    const encrypted = Buffer.from(encodedData, "base64");

    if (
        iv.length !== IV_LENGTH ||
        authTag.length !== AUTH_TAG_LENGTH ||
        encrypted.length === 0
    ) {
        throw new Error("Invalid encrypted secret data");
    }

    const key = getEncryptionKey();

    const decipher = createDecipheriv(ALGORITHM, key, iv);

    decipher.setAAD(Buffer.from(context, "utf8"));
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
        decipher.update(encrypted),
        decipher.final(),
    ]);

    return decrypted.toString("utf8");
}
