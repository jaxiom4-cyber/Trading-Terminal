/**
 * Fixed-capacity ring buffer — O(1) push, O(n) toArray.
 * When full, the oldest entry is silently overwritten.
 */
export class RingBuffer<T> {
  private readonly buffer: Array<T | undefined>;
  private head = 0; // points to next write slot
  private count = 0;

  constructor(private readonly capacity: number = 1024) {
    if (capacity < 1) throw new Error("RingBuffer capacity must be ≥ 1");
    this.buffer = new Array<T | undefined>(capacity).fill(undefined);
  }

  push(item: T): void {
    this.buffer[this.head] = item;
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) {
      this.count++;
    }
  }

  /** Returns items in insertion order (oldest → newest) */
  toArray(): T[] {
    if (this.count === 0) return [];

    const result: T[] = [];
    if (this.count < this.capacity) {
      // Buffer not yet full: data starts at index 0
      for (let i = 0; i < this.count; i++) {
        const item = this.buffer[i];
        if (item !== undefined) result.push(item);
      }
    } else {
      // Buffer full: oldest entry is at `head`
      for (let i = 0; i < this.capacity; i++) {
        const idx = (this.head + i) % this.capacity;
        const item = this.buffer[idx];
        if (item !== undefined) result.push(item);
      }
    }
    return result;
  }

  /** Most recent item, or undefined if empty */
  latest(): T | undefined {
    if (this.count === 0) return undefined;
    const idx = (this.head - 1 + this.capacity) % this.capacity;
    return this.buffer[idx];
  }

  get size(): number {
    return this.count;
  }

  get isFull(): boolean {
    return this.count === this.capacity;
  }

  clear(): void {
    this.head = 0;
    this.count = 0;
    this.buffer.fill(undefined);
  }
}
