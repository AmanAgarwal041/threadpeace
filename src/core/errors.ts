export class WorkerError extends Error {
  constructor(
    message: string,
    public readonly taskId?: string,
    public readonly workerId?: string,
  ) {
    super(message);
    this.name = 'WorkerError';
  }
}

export class TimeoutError extends Error {
  constructor(message = 'Task timed out') {
    super(message);
    this.name = 'TimeoutError';
  }
}

export class ClosureError extends Error {
  constructor(fnName: string) {
    super(
      `[threadpeace] Function "${fnName}" appears to reference outer-scope variables. ` +
        `Offloaded functions must be self-contained (no closure references).`,
    );
    this.name = 'ClosureError';
  }
}

export class CancelledError extends Error {
  constructor() {
    super('Task was cancelled');
    this.name = 'CancelledError';
  }
}
