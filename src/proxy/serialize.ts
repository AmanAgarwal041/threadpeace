// Handles serialization/deserialization for cross-thread data transfer.
// Uses structured clone semantics for most types; DOM node refs use a registry.

let nodeIdCounter = 0;
const nodeRegistry = new Map<string, Node>();

export function registerNode(node: Node): string {
  const id = `__node_${++nodeIdCounter}__`;
  nodeRegistry.set(id, node);
  return id;
}

export function resolveNode(id: string): Node | undefined {
  return nodeRegistry.get(id);
}

export function serializeForTransfer(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;

  // DOM Node
  if (typeof Node !== 'undefined' && value instanceof Node) {
    return { __nodeRef: registerNode(value) };
  }

  // Array
  if (Array.isArray(value)) {
    return value.map(serializeForTransfer);
  }

  // Plain object
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === 'function') continue; // functions can't transfer
    out[k] = serializeForTransfer(v);
  }
  return out;
}

export function deserializeFromTransfer(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;

  if (Array.isArray(value)) {
    return value.map(deserializeFromTransfer);
  }

  const obj = value as Record<string, unknown>;

  if (typeof obj.__nodeRef === 'string') {
    return resolveNode(obj.__nodeRef);
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = deserializeFromTransfer(v);
  }
  return out;
}
