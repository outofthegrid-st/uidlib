const hasNodeBuffer = typeof Buffer === "function";


export function bytesToHex(bytes: Uint8Array): string {
  if(hasNodeBuffer)
    return Buffer.from(bytes).toString("hex");

  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}

export function hexToBytes(hex: string): Uint8Array {
  if(hasNodeBuffer)
    return Buffer.from(hex, "hex");

  if(hex.length % 2 !== 0) {
    throw new Error("Invalid or malformed HEX string");
  }

  const arr = new Uint8Array(hex.length / 2);

  for(let i = 0; i < arr.length; i++) {
    const ss = i * 2;
    arr[i] = parseInt(hex.slice(ss, ss + 2), 16);
  }

  return arr;
}

export function bytesToBase64(bytes: Uint8Array): string {
  if(hasNodeBuffer)
    return Buffer.from(bytes).toString("base64");

  if(typeof btoa === "function") {
    let bin = "";
    bytes.forEach(b => bin += String.fromCharCode(b));

    return btoa(bin);
  }

  throw new Error("Unknown how to serialize a base64 string");
}

export function writeUintBE(value: number, byteLength: number): Uint8Array {
  const arr = new Uint8Array(byteLength);

  for(let i = byteLength - 1; i >= 0; i--) {
    arr[i] = value & 0xFF;
    value = Math.floor(value / 256);
  }

  return arr;
}
