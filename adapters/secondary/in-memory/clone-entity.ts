/**
 * Prototype-preserving shallow clone.
 *
 * Gives the in-memory stores value semantics, like rows in a real database:
 * an entity returned by a read can be mutated by the caller without
 * affecting persisted state until it is saved back.
 */
export function cloneEntity<T extends object>(entity: T): T {
  return Object.assign(Object.create(Object.getPrototypeOf(entity)) as T, entity);
}
