declare global {
  namespace App {}

  function report(pct: number, payload?: unknown): void;
}

export {};
