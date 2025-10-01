import { timestamp } from "./time";
import { randomBytes } from "./rand";
import { bytesToBase64, bytesToHex, writeUintBE } from "./bytes";


const BASE62_ALPHABET: string = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const BASE62URL_ALPHABET: string = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
const EPOCH_SEED: bigint = 1577836800000n;

const hsid_ = {
  lastT: 0n,
  ctr: 0,
};


/**
 * Spec-compliant UUIDv7 (RFC 9562):
 *  - 48-bit unix timestamp in milliseconds (big-endian) in the most significant bits
 *  - 4-bit version (7) in the high nibble of byte 6
 *  - 12 bits of rand_a (remaining low nibble of byte 6 + byte 7)
 *  - 2-bit variant '10' as the two top bits of byte 8
 *  - the rest random
 *
 * Returns canonical UUID string: 8-4-4-4-12 hex chars
 */
export function uuidv7(): string {
  // 48-bit timestamp (ms)
  const ms48 = BigInt(timestamp()) & 0xFFFFFFFFFFFFn; // mask to 48 bits

  // rand_a (12 bits) and rand_b (62 bits) -> generate 10 random bytes total
  // We'll create randA as 2 bytes (we'll use 12 bits of it),
  // and randB as 8 bytes (we'll mask to 62 bits by clearing top two bits later).
  const randA = randomBytes(2); // used for 12 bits
  const randB = randomBytes(8); // used for remaining 62 bits (will set variant bits)

  const bytes = new Uint8Array(16);

  // fill timestamp big-endian into bytes 0..5
  bytes[0] = Number((ms48 >> 40n) & 0xFFn);
  bytes[1] = Number((ms48 >> 32n) & 0xFFn);
  bytes[2] = Number((ms48 >> 24n) & 0xFFn);
  bytes[3] = Number((ms48 >> 16n) & 0xFFn);
  bytes[4] = Number((ms48 >> 8n)  & 0xFFn);
  bytes[5] = Number(ms48 & 0xFFn);

  // Version (4 bits = 7) goes in the high nibble of byte 6.
  // rand_a is 12 bits: high 4 bits go into low nibble of byte 6, remaining 8 bits go into byte 7.
  const randAVal = (randA[0] << 8) | randA[1]; // 16-bit but we'll take low 12 bits
  const randA12 = randAVal & 0x0FFF; // 12 bits

  bytes[6] = (0x7 << 4) | ((randA12 >> 8) & 0x0F); // version nibble in high 4 bits
  bytes[7] = randA12 & 0xFF;

  // rand_b occupies the remaining bits; byte 8 must have variant bits '10' in its top two bits.
  // We'll take randB bytes and ensure top two bits of bytes[8] are 10.
  // Calculate the 8 randB bytes directly:
  bytes[8]  = (randB[0] & 0x3F) | 0x80; // set top two bits to '10' (0b10xxxxxx)
  bytes[9]  = randB[1];
  bytes[10] = randB[2];
  bytes[11] = randB[3];
  bytes[12] = randB[4];
  bytes[13] = randB[5];
  bytes[14] = randB[6];
  bytes[15] = randB[7];

  const hex = bytesToHex(bytes);

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join("-");
}


export function wshortId(length: number = 12, s?: boolean): string {
  return _ra(length, s ? BASE62URL_ALPHABET : BASE62_ALPHABET);
}

export function shortId(): string {
  const ms = BigInt(timestamp()) - EPOCH_SEED;
  const prev = hsid_.lastT;

  let t48: bigint;
  let c: number;

  if(ms < prev) {
    t48 = prev & 0xFFFFFFFFFFFFn;
    c = ++hsid_.ctr & 0xFFFF;
  } else if(ms === prev) {
    t48 = ms & 0xFFFFFFFFFFFFn;
    c = ++hsid_.ctr & 0xFFFF;
  } else {
    hsid_.lastT = ms;
    hsid_.ctr = 0;

    t48 = ms & 0xFFFFFFFFFFFFn;
    c = 0;
  }

  const r64 = _csRandu64();
  let x: bigint = 0n;

  x |= t48 << 0x50n;
  x |= (r64 & 0xFFFFFFFFFFFFFFFFn) << 0x10n;
  x |= BigInt(c & 0xFFFF);

  return _tb62(x, BASE62_ALPHABET);
}


export function longId(): string {
  let e = randomBytes(0x30);
  const tarr_ = Array.from(e);

  for(let i = tarr_.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tarr_[i], tarr_[j]] = [tarr_[j], tarr_[i]];
  }

  e = new Uint8Array(tarr_);

  const now = BigInt(timestamp());
  const tsbuf = writeUintBE(Number(now & 0xFFFFFFFFFFFFn), 0x06);

  const estr = bytesToBase64(e)
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  
  return `${bytesToHex(tsbuf)}${estr}`;
}


export function uuid(): string {
  let d = new Date().getTime();

  if(typeof performance !== "undefined" && typeof performance.now === "function") {
    d += performance.now(); // use high-precision timer if available
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (d + Math.random() * 16) % 16 | 0;
    d = Math.floor(d / 16);
      
    return (c === "x" ? r : (r & 0x3 | 0x8)).toString(16);
  });
}


function _ra(l: number, A: string): string {
  if(l <= 0) return "";
  const n = A.length;

  if(n < 0x02 || n > 0xFF) {
    throw new Error("Alphabet size for randm ID must be in [2, 255]");
  }

  const out: string[] = [];
  const acceptable = 0x100 - (0x100 % n);

  while(out.length < l) {
    const buf = randomBytes(Math.ceil((l - out.length) * 1.3));

    for(let i = 0; i < buf.length && out.length < l; i++) {
      if(buf[i] < acceptable) {
        out.push(A[buf[i] % n]);
      }
    }
  }

  return out.join("");
}

function _csRandu64(): bigint {
  const b = randomBytes(0x08);

  return (BigInt(b[0]) << 56n) |
         (BigInt(b[1]) << 48n) |
         (BigInt(b[2]) << 40n) |
         (BigInt(b[3]) << 32n) |
         (BigInt(b[4]) << 24n) |
         (BigInt(b[5]) << 16n) |
         (BigInt(b[6]) << 8n)  |
          BigInt(b[7]);
}

function _tb62(x: bigint, A: string = BASE62_ALPHABET): string {
  if(x === 0n)
    return "0";

  let s: string = "";
  const B = BigInt(A.length);

  while(x > 0n) {
    const d = Number(x % B);

    s = A[d] + s;
    x = x / B;
  }

  return s;
}
