import type { HttpRequest } from '@whattomine/domain';
import type { Stub } from './stub';

class StubRegistry {
  private readonly stubs = new Map<string, Stub>();
  private nextId = 1;

  register(stub: Stub): string {
    if (!stub) throw new TypeError('Expected a stub');
    const id = 'stub_' + this.nextId++;
    this.stubs.set(id, stub);
    return id;
  }

  find(method: string, path: string, request: HttpRequest): string[] {
    return Array.from(this.stubs.entries())
      .filter(([, stub]) => stub.matches(method, path, request))
      // Reverse registration order first so equal specificity favors newer stubs.
      .reverse()
      .sort(([, a], [, b]) => b.specificity - a.specificity)
      .map(([id]) => id);
  }

  findBest(method: string, path: string, request: HttpRequest): string | undefined {
    return this.find(method, path, request)[0];
  }

  get(id: string): Stub | undefined {
    return this.stubs.get(id);
  }

  ids(): string[] {
    return Array.from(this.stubs.keys());
  }

  remove(id: string): Stub | undefined {
    const stub = this.stubs.get(id);
    this.stubs.delete(id);
    return stub;
  }

  clear(): void {
    this.stubs.clear();
  }
}

export { StubRegistry };
