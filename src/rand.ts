export function randomBytes(n: number = 0x40): Uint8Array {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { randomBytes } = require("node:crypto");
    return randomBytes(n);
  } catch {
    if(typeof globalThis?.crypto?.getRandomValues !== "function") {
      throw new Error("Secure cryptographic API isn't found at current environment");
    }

    const u8 = new Uint8Array(n);
    globalThis.crypto.getRandomValues(u8);

    return u8;
  }
}
