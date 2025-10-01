const hasPerformanceNow = (typeof globalThis !== "undefined" &&
  typeof globalThis.performance !== "undefined" &&
  typeof globalThis.performance.now === "function"
);


export function timestamp(hr: boolean = false): number {
  return (hr && hasPerformanceNow ? globalThis.performance : Date).now();
}
