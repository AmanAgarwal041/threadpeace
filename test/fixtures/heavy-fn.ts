/** Synchronous CPU-bound computation — deterministic Fibonacci. */
export function fibonacci(n: number): number {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

/** Sums all numbers in an array. */
export function sumArray(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0);
}
